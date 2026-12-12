import type { ResponseMode } from '../../domain/types';
import { isVoiceMode } from '../input/micStream';

export class AudioPlaybackError extends Error {
  readonly name = 'AudioPlaybackError';

  constructor(message: string) {
    super(message);
  }
}

type PlaySource = { url: string } | { blob: Blob; id?: string };

type Listener = () => void;

/** One silent sample. Played inside the tap so Android Chrome accepts later clips. */
const SILENT_WAV =
  'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQAAAAA=';

function playbackError(error: unknown): AudioPlaybackError {
  if (error instanceof AudioPlaybackError) return error;
  const name = error instanceof DOMException ? error.name : error instanceof Error ? error.name : '';
  if (name === 'NotAllowedError' || name === 'SecurityError') return new AudioPlaybackError('NotAllowedError');
  const message = error instanceof Error && error.message ? error.message : 'audio';
  return new AudioPlaybackError(message);
}

/**
 * One AudioContext for the run. unlock() must run inside the Start click.
 * resume() and the silent element play() happen in that same turn, before any await.
 * play() resolves when playback ends. stop() ends a started clip immediately.
 * A clip that never started rejects. Fetch, decode, and autoplay blocks reject too.
 */
export class AudioPlayer {
  private context: AudioContext | null = null;
  private primed = false;
  private htmlPrimed = false;
  private sessionType: 'play-and-record' | 'playback' | null = null;
  private ownerId = 0;
  private gestureAudio: HTMLAudioElement | null = null;
  private readonly cache = new Map<string, AudioBuffer>();
  private readonly blobIds = new WeakMap<Blob, string>();
  private blobSeq = 0;
  private playId = 0;
  private node: AudioBufferSourceNode | null = null;
  private tone: OscillatorNode | null = null;
  private finish: (() => void) | null = null;
  private chimeTimer = 0;
  private chimeLive = false;
  private chimeNodes: { osc: OscillatorNode; gain: GainNode }[] = [];
  private readonly listeners: Record<'playing' | 'ended', Set<Listener>> = {
    playing: new Set(),
    ended: new Set(),
  };

  unlock(mode?: ResponseMode): void {
    if (mode !== undefined) {
      this.sessionType = isVoiceMode(mode) ? 'play-and-record' : 'playback';
    }
    this.applyAudioSession();
    const ctx = this.ensureContext();
    if (ctx) {
      // Always call resume in this turn. The state can still say "running"
      // for a moment on Android Chrome, and a missed resume blocks item 0.
      void ctx.resume().catch(() => undefined);
    }
    if (!this.primed || (ctx && (ctx.state as string) === 'interrupted')) {
      this.primed = true;
      if (ctx) this.tapSilentBuffer(ctx);
    }
    if (!this.htmlPrimed) {
      this.htmlPrimed = true;
      this.tapHtmlAudio();
    }
  }

  /** Re-nudge Web Audio after mic capture attaches on mobile/Bluetooth routes. */
  ensureRunning(): void {
    const ctx = this.context;
    if (!ctx) return;
    void ctx.resume().catch(() => undefined);
    this.tapSilentBuffer(ctx);
  }

  /** Increment and return the active playback-owner id for unmount cancellation checks. */
  claimOwner(): number {
    this.ownerId += 1;
    return this.ownerId;
  }

  /** Stop only when the caller still owns the singleton player. */
  stopIfOwner(ownerId: number): void {
    if (this.ownerId !== ownerId) return;
    this.stop();
  }

  on(event: 'playing' | 'ended', listener: Listener): () => void {
    this.listeners[event].add(listener);
    return () => this.listeners[event].delete(listener);
  }

  async play(source: PlaySource): Promise<void> {
    const id = ++this.playId;
    this.stopNode(false);
    const ctx = this.requireContext();
    try {
      if (ctx.state !== 'running') await ctx.resume();
    } catch (error) {
      if (id !== this.playId) throw new AudioPlaybackError('cancelled');
      throw playbackError(error);
    }
    if (id !== this.playId) throw new AudioPlaybackError('cancelled');
    if (ctx.state !== 'running') throw new AudioPlaybackError('NotAllowedError');
    const buffer = await this.bufferFor(source, ctx);
    if (id !== this.playId) throw new AudioPlaybackError('cancelled');
    if (ctx.state !== 'running') throw new AudioPlaybackError('NotAllowedError');
    await new Promise<void>((resolve, reject) => {
      if (id !== this.playId) {
        reject(new AudioPlaybackError('cancelled'));
        return;
      }
      let settled = false;
      const succeed = () => {
        if (settled) return;
        settled = true;
        resolve();
      };
      const fail = (error: AudioPlaybackError) => {
        if (settled) return;
        settled = true;
        this.finish = null;
        this.node = null;
        reject(error);
      };
      const node = ctx.createBufferSource();
      node.buffer = buffer;
      node.connect(ctx.destination);
      this.node = node;
      this.finish = () => {
        this.finish = null;
        succeed();
      };
      node.onended = () => {
        if (this.playId !== id || settled) return;
        this.node = null;
        this.finish = null;
        if (ctx.state !== 'running') {
          fail(new AudioPlaybackError('NotAllowedError'));
          return;
        }
        this.emit('ended');
        succeed();
      };
      try {
        node.start();
        if (ctx.state !== 'running') {
          try {
            node.disconnect();
          } catch {
            /* already disconnected */
          }
          fail(new AudioPlaybackError('NotAllowedError'));
          return;
        }
        if (!settled) this.emit('playing');
      } catch (error) {
        fail(playbackError(error));
      }
    });
  }

  /** Neutral 150 ms tone at −24 dBFS. Not speech. */
  playTone(ms = 150): Promise<void> {
    const id = ++this.playId;
    this.stopNode(false);
    this.stopTone();
    const ctx = this.requireContext();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    gain.gain.value = 10 ** (-24 / 20);
    osc.frequency.value = 440;
    osc.connect(gain);
    gain.connect(ctx.destination);
    this.tone = osc;
    this.emit('playing');
    return new Promise((resolve) => {
      const finish = () => {
        if (this.tone === osc) this.tone = null;
        try {
          gain.disconnect();
        } catch {
          /* already disconnected */
        }
        if (id === this.playId) this.emit('ended');
        resolve();
      };
      osc.onended = finish;
      try {
        osc.start();
        osc.stop(ctx.currentTime + ms / 1000);
      } catch {
        finish();
      }
    });
  }

  /** Repeating warm two-tone bell. Uses the already-unlocked context. No clip file. */
  startChime(): void {
    this.stopChime();
    const ctx = this.requireContext();
    void ctx.resume();
    this.chimeLive = true;
    const ring = (freq: number, when: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, when);
      gain.gain.exponentialRampToValueAtTime(0.16, when + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, when + 0.45);
      osc.connect(gain);
      gain.connect(ctx.destination);
      this.chimeNodes.push({ osc, gain });
      try {
        osc.start(when);
        osc.stop(when + 0.48);
      } catch {
        /* already stopped */
      }
    };
    const pulse = () => {
      if (!this.chimeLive || !this.context) return;
      const now = this.context.currentTime;
      ring(523.25, now);
      ring(659.25, now + 0.16);
    };
    pulse();
    this.chimeTimer = window.setInterval(pulse, 880);
  }

  stopChime(): void {
    this.chimeLive = false;
    if (this.chimeTimer) {
      window.clearInterval(this.chimeTimer);
      this.chimeTimer = 0;
    }
    const now = this.context?.currentTime ?? 0;
    for (const { osc, gain } of this.chimeNodes) {
      try {
        gain.gain.cancelScheduledValues(now);
        gain.gain.setValueAtTime(0, now);
      } catch {
        /* already silent */
      }
      try {
        osc.stop(now);
      } catch {
        /* already stopped */
      }
      try {
        osc.disconnect();
      } catch {
        /* already disconnected */
      }
      try {
        gain.disconnect();
      } catch {
        /* already disconnected */
      }
    }
    this.chimeNodes = [];
  }

  stop(): void {
    this.playId += 1;
    this.primed = false;
    const finish = this.finish;
    this.finish = null;
    const hadNode = Boolean(this.node) || Boolean(this.tone);
    this.stopNode(false);
    this.stopTone();
    this.stopChime();
    if (hadNode) this.emit('ended');
    finish?.();
  }

  private stopTone(): void {
    const osc = this.tone;
    this.tone = null;
    if (!osc) return;
    osc.onended = null;
    try {
      osc.stop();
    } catch {
      /* already stopped */
    }
    try {
      osc.disconnect();
    } catch {
      /* already disconnected */
    }
  }

  private tapSilentBuffer(ctx: AudioContext): void {
    if (typeof ctx.createBuffer !== 'function' || typeof ctx.createBufferSource !== 'function') return;
    try {
      const buffer = ctx.createBuffer(1, 1, ctx.sampleRate || 22050);
      const node = ctx.createBufferSource();
      node.buffer = buffer;
      node.connect(ctx.destination);
      node.start();
    } catch {
      /* resume() was already requested in this turn. */
    }
  }

  private tapHtmlAudio(): void {
    if (typeof Audio === 'undefined') return;
    try {
      const el = this.gestureAudio ?? new Audio();
      this.gestureAudio = el;
      el.setAttribute('playsinline', '');
      el.preload = 'auto';
      if (!el.src) el.src = SILENT_WAV;
      const pending = el.play();
      void pending?.catch(() => undefined);
    } catch {
      /* The AudioContext resume still stands. */
    }
  }

  private applyAudioSession(): void {
    try {
      if (typeof navigator !== 'undefined' && 'audioSession' in navigator) {
        const audioSession = (navigator as unknown as { audioSession?: { type?: string } }).audioSession;
        if (audioSession) audioSession.type = this.sessionType ?? 'playback';
      }
    } catch {
      /* audioSession is unsupported or read-only */
    }
  }

  private ensureContext(): AudioContext | null {
    const Ctx =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (Ctx && !this.context) this.context = new Ctx();
    return this.context;
  }

  private requireContext(): AudioContext {
    this.applyAudioSession();
    const ctx = this.ensureContext();
    if (!ctx) throw new AudioPlaybackError('AudioContext unavailable');
    return ctx;
  }

  private stopNode(emit: boolean): void {
    const node = this.node;
    this.node = null;
    if (!node) return;
    node.onended = null;
    try {
      node.stop();
    } catch {
      /* already stopped */
    }
    try {
      node.disconnect();
    } catch {
      /* already disconnected */
    }
    if (emit) this.emit('ended');
  }

  private emit(event: 'playing' | 'ended'): void {
    for (const listener of this.listeners[event]) listener();
  }

  private async bufferFor(source: PlaySource, ctx: AudioContext): Promise<AudioBuffer> {
    const key = 'url' in source ? `url:${source.url}` : `blob:${this.blobKey(source)}`;
    const cached = this.cache.get(key);
    if (cached) return cached;
    const bytes = 'url' in source ? await this.fetchBytes(source.url) : await source.blob.arrayBuffer();
    let decoded: AudioBuffer;
    try {
      decoded = await ctx.decodeAudioData(bytes.slice(0));
    } catch (error) {
      throw new AudioPlaybackError(error instanceof Error ? error.message : 'decode');
    }
    this.cache.set(key, decoded);
    return decoded;
  }

  private blobKey(source: { blob: Blob; id?: string }): string {
    if (source.id) return source.id;
    const existing = this.blobIds.get(source.blob);
    if (existing) return existing;
    const next = `b${(this.blobSeq += 1)}`;
    this.blobIds.set(source.blob, next);
    return next;
  }

  private async fetchBytes(url: string): Promise<ArrayBuffer> {
    let response: Response;
    try {
      response = await fetch(url);
    } catch (error) {
      throw new AudioPlaybackError(error instanceof Error ? error.message : 'fetch');
    }
    if (!response.ok) throw new AudioPlaybackError(`fetch ${response.status}`);
    return response.arrayBuffer();
  }
}

let shared: AudioPlayer | null = null;

export function sharedPlayer(): AudioPlayer {
  if (!shared) shared = new AudioPlayer();
  return shared;
}

export function unlockAudio(mode?: ResponseMode): void {
  const player = sharedPlayer();
  player.claimOwner();
  player.unlock(mode);
}
