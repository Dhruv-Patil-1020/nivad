import { afterEach, describe, expect, it, vi } from 'vitest';
import { mr } from '../domain/strings.mr';
import { currentMicOwner, releaseClaim } from './input/micOwner';
import {
  FamilyRecorder,
  MAX_RECORDING_MS,
  marathiForRecorderError,
  pickMimeType,
} from './recorder';

const originalDevices = navigator.mediaDevices;

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: originalDevices });
  if (currentMicOwner() === 'recorder') releaseClaim('recorder');
});

describe('pickMimeType', () => {
  it('uses the first supported type in the blueprint order', () => {
    expect(pickMimeType((mime) => mime === 'audio/mp4')).toBe('audio/mp4');
    expect(pickMimeType(() => false)).toBeUndefined();
    expect(pickMimeType((mime) => mime === 'audio/webm' || mime.startsWith('audio/webm'))).toBe(
      'audio/webm;codecs=opus',
    );
  });
});

describe('marathiForRecorderError', () => {
  it('maps the three microphone failures', () => {
    expect(marathiForRecorderError(new DOMException('no', 'NotAllowedError')).marathi).toBe(mr['err.mic-denied']);
    expect(marathiForRecorderError(new DOMException('no', 'NotFoundError')).marathi).toBe(mr['err.mic-missing']);
    expect(marathiForRecorderError(new DOMException('no', 'NotReadableError')).marathi).toBe(mr['err.mic-busy']);
  });
});

describe('FamilyRecorder', () => {
  it('stops on its own at 5 seconds', async () => {
    class FakeRecorder extends EventTarget {
      state: 'inactive' | 'recording' = 'inactive';
      mimeType: string;
      ondataavailable: ((event: BlobEvent) => void) | null = null;
      onstop: (() => void) | null = null;
      onerror: (() => void) | null = null;

      constructor(_stream: MediaStream, options?: { mimeType?: string }) {
        super();
        this.mimeType = options?.mimeType ?? '';
      }

      start() {
        this.state = 'recording';
      }

      stop() {
        this.state = 'inactive';
        const data = new Blob(['audio-bytes'], { type: this.mimeType });
        this.ondataavailable?.({ data } as BlobEvent);
        this.onstop?.();
      }
    }

    vi.stubGlobal('MediaRecorder', Object.assign(FakeRecorder, {
      isTypeSupported: (mime: string) => mime === 'audio/webm;codecs=opus',
    }));
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: {
        getUserMedia: async () => ({
          getTracks: () => [{ stop() {} }],
        }),
      },
    });

    vi.useFakeTimers();
    const recorder = new FamilyRecorder();
    await recorder.start();
    const pending = recorder.whenStopped();
    await vi.advanceTimersByTimeAsync(MAX_RECORDING_MS);
    const result = await pending;
    expect(result.mime).toBe('audio/webm;codecs=opus');
    expect(result.blob.size).toBeGreaterThan(0);
    expect(result.durationMs).toBeLessThanOrEqual(MAX_RECORDING_MS);
  });

  it('cancel waits for a pending getUserMedia and never starts MediaRecorder', async () => {
    let constructed = 0;
    const started = vi.fn();
    class FakeRecorder {
      state: 'inactive' | 'recording' = 'inactive';
      mimeType = '';
      onstop: (() => void) | null = null;
      constructor() {
        constructed += 1;
      }
      start() {
        started();
        this.state = 'recording';
      }
      stop() {
        this.state = 'inactive';
        this.onstop?.();
      }
    }
    vi.stubGlobal('MediaRecorder', Object.assign(FakeRecorder, { isTypeSupported: () => true }));
    let resolveGum: (stream: MediaStream) => void = () => undefined;
    const gum = new Promise<MediaStream>((resolve) => {
      resolveGum = resolve;
    });
    const trackStop = vi.fn();
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: { getUserMedia: () => gum },
    });

    const recorder = new FamilyRecorder();
    const starting = recorder.start();
    let cancelSettled = false;
    const cancelling = recorder.cancel().then(() => {
      cancelSettled = true;
    });
    await Promise.resolve();
    expect(cancelSettled).toBe(false);
    expect(currentMicOwner()).toBe('recorder');

    resolveGum({ getTracks: () => [{ stop: trackStop }] } as unknown as MediaStream);
    await cancelling;
    await starting;
    expect(cancelSettled).toBe(true);
    expect(trackStop).toHaveBeenCalled();
    expect(constructed).toBe(0);
    expect(started).not.toHaveBeenCalled();
    expect(currentMicOwner()).toBeNull();
  });

  it('cancel resolves when getUserMedia rejects and releases the mic', async () => {
    let rejectGum: (error: unknown) => void = () => undefined;
    const gum = new Promise<MediaStream>((_resolve, reject) => {
      rejectGum = reject;
    });
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: { getUserMedia: () => gum },
    });
    const recorder = new FamilyRecorder();
    const starting = recorder.start();
    let cancelSettled = false;
    const cancelling = recorder.cancel().then(() => {
      cancelSettled = true;
    });
    await Promise.resolve();
    expect(cancelSettled).toBe(false);
    expect(currentMicOwner()).toBe('recorder');

    rejectGum(new DOMException('denied', 'NotAllowedError'));
    await cancelling;
    await expect(starting).rejects.toThrow(mr['err.mic-denied']);
    expect(cancelSettled).toBe(true);
    expect(currentMicOwner()).toBeNull();
  });
});
