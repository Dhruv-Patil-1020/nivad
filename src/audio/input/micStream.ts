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
    echoCancellation,
    noiseSuppression,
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

export async function acquireMic(options: MicAcquireOptions): Promise<MediaStream> {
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
