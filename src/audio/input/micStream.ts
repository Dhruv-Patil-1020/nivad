import type { MicErrorReason } from '../../domain/flow/events';
import { mr } from '../../domain/strings.mr';
import type { ResponseMode } from '../../domain/types';

export type MicErrorCode = 'NotAllowed' | 'NotFound' | 'NotReadable' | 'Overconstrained' | 'Security';

export class MicStreamError extends Error {
  readonly code: MicErrorCode;
  readonly reason: MicErrorReason;
  readonly marathi: string;
  readonly action: string;

  constructor(code: MicErrorCode, reason: MicErrorReason, marathi: string) {
    super(marathi);
    this.name = 'MicStreamError';
    this.code = code;
    this.reason = reason;
    this.marathi = marathi;
    this.action = mr['touch.switch'];
  }
}

export type MicAcquireOptions = {
  noiseSuppression: boolean;
  /** Default on. Browser tests turn it off so a fake file is not warped into the keep band. */
  echoCancellation?: boolean;
};

export function micConstraints(noiseSuppression: boolean, echoCancellation = true): MediaTrackConstraints {
  return {
    echoCancellation: echoCancellation !== false,
    noiseSuppression: Boolean(noiseSuppression),
    autoGainControl: false,
    channelCount: 1,
  };
}

export function mapMicError(error: unknown): MicStreamError {
  const name = error instanceof DOMException || error instanceof Error ? error.name : '';
  if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
    return new MicStreamError('NotAllowed', 'denied', mr['err.mic-denied']);
  }
  if (name === 'SecurityError') {
    return new MicStreamError('Security', 'denied', mr['err.mic-denied']);
  }
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
    return new MicStreamError('NotFound', 'missing', mr['err.mic-missing']);
  }
  if (name === 'OverconstrainedError') {
    return new MicStreamError('Overconstrained', 'missing', mr['err.mic-missing']);
  }
  if (name === 'NotReadableError' || name === 'TrackStartError' || name === 'AbortError') {
    return new MicStreamError('NotReadable', 'busy', mr['err.mic-busy']);
  }
  return new MicStreamError('NotReadable', 'busy', mr['err.mic-busy']);
}

/** Map any caught microphone error to a clean Marathi message for the UI. */
export function micErrorMessage(error: unknown): string {
  if (error instanceof MicStreamError) return error.marathi;
  return mapMicError(error).marathi;
}

export async function acquireMic(options: MicAcquireOptions): Promise<MediaStream> {
  if (hasPendingMicTeardown()) await waitForMicTeardown();
  if (!navigator.mediaDevices?.getUserMedia) {
    throw new MicStreamError('NotFound', 'missing', mr['err.mic-missing']);
  }
  try {
    return await navigator.mediaDevices.getUserMedia({
      audio: micConstraints(options.noiseSuppression, options.echoCancellation !== false),
    });
  } catch (error) {
    throw mapMicError(error);
  }
}

export type MicTrackReport = {
  backend: 'worklet' | 'script' | 'meter' | 'none';
  requestedNoiseSuppression: boolean;
  requestedEchoCancellation: boolean;
  requestedAutoGainControl: boolean;
  requestedChannelCount: number;
  noiseSuppression?: boolean;
  echoCancellation?: boolean;
  autoGainControl?: boolean;
  sampleRate?: number;
  channelCount?: number;
};

export function readTrackReport(
  stream: MediaStream,
  requested: {
    noiseSuppression: boolean;
    echoCancellation: boolean;
    autoGainControl: boolean;
    channelCount: number;
  },
  backend: MicTrackReport['backend'],
): MicTrackReport {
  const tracks = typeof stream.getAudioTracks === 'function' ? stream.getAudioTracks() : [];
  const settings = tracks[0]?.getSettings?.() ?? {};
  const report: MicTrackReport = {
    backend,
    requestedNoiseSuppression: requested.noiseSuppression,
    requestedEchoCancellation: requested.echoCancellation,
    requestedAutoGainControl: requested.autoGainControl,
    requestedChannelCount: requested.channelCount,
  };
  if (typeof settings.noiseSuppression === 'boolean') report.noiseSuppression = settings.noiseSuppression;
  if (typeof settings.echoCancellation === 'boolean') report.echoCancellation = settings.echoCancellation;
  if (typeof settings.autoGainControl === 'boolean') report.autoGainControl = settings.autoGainControl;
  if (typeof settings.sampleRate === 'number') report.sampleRate = settings.sampleRate;
  if (typeof settings.channelCount === 'number') report.channelCount = settings.channelCount;
  return report;
}

export function releaseStream(stream: MediaStream | null): void {
  stream?.getTracks().forEach((track) => track.stop());
}

export function isVoiceMode(mode: ResponseMode): boolean {
  return mode === 'voice' || mode === 'voice-caregiver-confirm';
}

let primed: Promise<MediaStream> | null = null;

/** Call inside the Start press, before any await, so the browser treats it as a gesture. */
export function primeMic(noiseSuppression: boolean, echoCancellation = true): void {
  if (primed) return;
  const request = acquireMic({ noiseSuppression, echoCancellation });
  primed = request;
  request.catch(() => undefined);
}

export function takePrimedMic(): Promise<MediaStream> | null {
  const pending = primed;
  primed = null;
  return pending;
}

const TEARDOWN_WAIT_CAP_MS = 400;
let pendingTeardown: Promise<void> | null = null;
const activeTeardowns = new Set<Promise<void>>();

/** Register an in-flight stream/capture teardown so the next startup serializes behind it. */
export function trackMicTeardown(work: Promise<unknown> | void | null | undefined): Promise<void> {
  if (!work) return Promise.resolve();
  const entry = Promise.resolve(work).then(
    () => undefined,
    () => undefined,
  );
  activeTeardowns.add(entry);
  const combined = Promise.all(activeTeardowns).then(() => undefined);
  pendingTeardown = combined;
  void entry.finally(() => {
    activeTeardowns.delete(entry);
    if (activeTeardowns.size === 0 && pendingTeardown === combined) {
      pendingTeardown = null;
    }
  });
  return entry;
}

export function hasPendingMicTeardown(): boolean {
  return pendingTeardown !== null;
}

/** Wait for active mic teardown to settle, strictly capped so a stuck close() never hangs startup. */
export async function waitForMicTeardown(maxMs = TEARDOWN_WAIT_CAP_MS): Promise<void> {
  let remaining = Math.max(0, maxMs);
  while (pendingTeardown) {
    const current = pendingTeardown;
    if (remaining <= 0) return;
    const started = Date.now();
    let timedOut = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      await Promise.race([
        current,
        new Promise<void>((resolve) => {
          timer = globalThis.setTimeout(() => {
            timedOut = true;
            resolve();
          }, remaining);
        }),
      ]);
    } finally {
      if (timer !== undefined) globalThis.clearTimeout(timer);
    }
    if (timedOut) {
      if (pendingTeardown === current) {
        activeTeardowns.clear();
        pendingTeardown = null;
      }
      return;
    }
    remaining -= Math.max(0, Date.now() - started);
    if (remaining <= 0) return;
  }
}
