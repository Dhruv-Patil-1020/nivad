export class AudioPlaybackError extends Error {
  readonly name = 'AudioPlaybackError';

  constructor(message: string) {
    super(message);
  }
}

type PlaySource = { url: string } | { blob: Blob; id?: string };

type Listener = () => void;

/**
 * One AudioContext for the run. unlock() must run inside the Start click.
 * play() resolves when playback ends. stop() ends it immediately.
 * Fetch and decode failures reject with AudioPlaybackError.
 */
export class AudioPlayer {
  private context: AudioContext | null = null;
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

  unlock(): void {
    const Ctx =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    if (!this.context) this.context = new Ctx();
    if (this.context.state === 'suspended') void this.context.resume();
  }

  on(event: 'playing' | 'ended', listener: Listener): () => void {
    this.listeners[event].add(listener);
    return () => this.listeners[event].delete(listener);
  }

  async play(source: PlaySource): Promise<void> {
    const id = ++this.playId;
    this.stopNode(false);
    const ctx = this.requireContext();
    if (ctx.state === 'suspended') await ctx.resume();
    if (id !== this.playId) return;
    const buffer = await this.bufferFor(source, ctx);
    if (id !== this.playId) return;
    await new Promise<void>((resolve, reject) => {
      if (id !== this.playId) {
        resolve();
        return;
      }
      const node = ctx.createBufferSource();
      node.buffer = buffer;
      node.connect(ctx.destination);
      this.node = node;
      this.finish = () => {
        this.finish = null;
        resolve();
      };
      node.onended = () => {
        if (this.playId !== id) return;
        this.node = null;
        this.finish = null;
        this.emit('ended');
        resolve();
      };
      try {
        node.start();
        this.emit('playing');
      } catch (error) {
        this.finish = null;
        reject(error instanceof AudioPlaybackError ? error : new AudioPlaybackError('start'));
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

  private requireContext(): AudioContext {
    this.unlock();
    if (!this.context) throw new AudioPlaybackError('AudioContext unavailable');
    return this.context;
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

export function unlockAudio(): void {
  sharedPlayer().unlock();
}
