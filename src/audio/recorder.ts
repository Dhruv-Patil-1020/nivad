import { mr } from '../domain/strings.mr';
import { claimExclusive, releaseClaim } from './input/micOwner';

export const RECORDING_MIME_TYPES = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/webm'] as const;

export const MAX_RECORDING_MS = 5000;

export type RecordingResult = {
  blob: Blob;
  mime: string;
  durationMs: number;
};

export type RecorderErrorCode = 'NotAllowedError' | 'NotFoundError' | 'NotReadableError';

export class FamilyRecorderError extends Error {
  readonly code: RecorderErrorCode;
  readonly marathi: string;

  constructor(code: RecorderErrorCode, marathi: string) {
    super(marathi);
    this.name = 'FamilyRecorderError';
    this.code = code;
    this.marathi = marathi;
  }
}

export function pickMimeType(
  isSupported: (mime: string) => boolean = (mime) =>
    typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(mime),
): string | undefined {
  return RECORDING_MIME_TYPES.find((mime) => isSupported(mime));
}

export function marathiForRecorderError(error: unknown): FamilyRecorderError {
  const name = error instanceof DOMException || error instanceof Error ? error.name : '';
  if (name === 'NotAllowedError' || name === 'PermissionDeniedError' || name === 'SecurityError') {
    return new FamilyRecorderError('NotAllowedError', mr['err.mic-denied']);
  }
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError' || name === 'OverconstrainedError') {
    return new FamilyRecorderError('NotFoundError', mr['err.mic-missing']);
  }
  if (name === 'NotReadableError' || name === 'TrackStartError' || name === 'AbortError') {
    return new FamilyRecorderError('NotReadableError', mr['err.mic-busy']);
  }
  return new FamilyRecorderError('NotReadableError', mr['err.mic-busy']);
}

export class FamilyRecorder {
  private media: MediaRecorder | null = null;
  private stream: MediaStream | null = null;
  private chunks: Blob[] = [];
  private startedAt = 0;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private mime = '';
  private done: Promise<RecordingResult> | null = null;
  private finish: ((result: RecordingResult) => void) | null = null;
  private settled = false;

  getStream(): MediaStream | null {
    return this.stream;
  }

  async start(maxMs = MAX_RECORDING_MS): Promise<void> {
    if (this.media?.state === 'recording') return;
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new FamilyRecorderError('NotFoundError', mr['err.mic-missing']);
    }
    claimExclusive('recorder');
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch (error) {
      releaseClaim('recorder');
      throw marathiForRecorderError(error);
    }
    const mime = pickMimeType() ?? '';
    let media: MediaRecorder;
    try {
      media = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
    } catch (error) {
      releaseClaim('recorder');
      stream.getTracks().forEach((track) => track.stop());
      throw marathiForRecorderError(error);
    }
    this.stream = stream;
    this.media = media;
    this.mime = media.mimeType || mime;
    this.chunks = [];
    this.settled = false;
    this.done = new Promise<RecordingResult>((resolve) => {
      this.finish = resolve;
    });
    media.ondataavailable = (event) => {
      if (event.data.size > 0) this.chunks.push(event.data);
    };
    media.onerror = () => {
      this.complete({
        blob: new Blob(this.chunks, { type: this.mime || 'application/octet-stream' }),
        mime: this.mime,
        durationMs: this.elapsed(maxMs),
      });
    };
    media.onstop = () => {
      const type = media.mimeType || this.mime || 'application/octet-stream';
      this.complete({
        blob: new Blob(this.chunks, { type }),
        mime: type,
        durationMs: this.elapsed(maxMs),
      });
    };
    media.start(200);
    this.startedAt = performance.now();
    this.timer = setTimeout(() => {
      void this.stop().catch(() => undefined);
    }, maxMs);
  }

  whenStopped(): Promise<RecordingResult> {
    if (!this.done) {
      return Promise.reject(new FamilyRecorderError('NotReadableError', mr['err.mic-busy']));
    }
    return this.done;
  }

  async stop(): Promise<RecordingResult> {
    const pending = this.done;
    if (!pending) {
      throw new FamilyRecorderError('NotReadableError', mr['err.mic-busy']);
    }
    if (this.timer !== undefined) {
      clearTimeout(this.timer);
      this.timer = undefined;
    }
    if (this.media && this.media.state === 'recording') {
      this.media.stop();
    }
    return pending;
  }

  private elapsed(maxMs: number): number {
    return Math.max(0, Math.min(maxMs, Math.round(performance.now() - this.startedAt)));
  }

  private complete(result: RecordingResult): void {
    if (this.settled) return;
    this.settled = true;
    releaseClaim('recorder');
    this.stream?.getTracks().forEach((track) => track.stop());
    this.stream = null;
    this.media = null;
    this.finish?.(result);
  }
}
