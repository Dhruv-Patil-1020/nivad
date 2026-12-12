import { afterEach, describe, expect, it, vi } from 'vitest';
import { mr } from '../../domain/strings.mr';
import { claimExclusive, currentMicOwner, holdSwitch, releaseClaim } from './micOwner';
import {
  acquireMic,
  hasPendingMicTeardown,
  mapMicError,
  micConstraints,
  primeMic,
  takePrimedMic,
  trackMicTeardown,
  waitForMicTeardown,
} from './micStream';

describe('mic stream errors', () => {
  const originalDevices = navigator.mediaDevices;

  afterEach(() => {
    Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: originalDevices });
    void takePrimedMic();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('maps permission, device, and capture failures onto Marathi actions', () => {
    expect(mapMicError(new DOMException('no', 'NotAllowedError'))).toMatchObject({
      code: 'NotAllowed',
      reason: 'denied',
      marathi: mr['err.mic-denied'],
      action: mr['touch.switch'],
    });
    expect(mapMicError(new DOMException('no', 'SecurityError')).code).toBe('Security');
    expect(mapMicError(new DOMException('no', 'NotFoundError')).reason).toBe('missing');
    expect(mapMicError(new DOMException('no', 'OverconstrainedError')).code).toBe('Overconstrained');
    expect(mapMicError(new DOMException('no', 'NotReadableError')).reason).toBe('busy');
  });

  it('asks for echo cancellation, no gain control, and the chosen noise suppression', () => {
    expect(micConstraints(true)).toMatchObject({
      echoCancellation: true,
      noiseSuppression: true,
      autoGainControl: false,
      channelCount: 1,
    });
    expect(micConstraints(false).noiseSuppression).toBe(false);
    expect(micConstraints(true, false).echoCancellation).toBe(false);
  });

  it('passes autoGainControl: false and echoCancellation: true to getUserMedia', async () => {
    const stream = { getTracks: () => [], getAudioTracks: () => [] } as unknown as MediaStream;
    const getUserMedia = vi.fn(async () => stream);
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: { getUserMedia },
    });

    await expect(acquireMic({ noiseSuppression: true })).resolves.toBe(stream);
    expect(getUserMedia).toHaveBeenCalledWith({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: false,
        channelCount: 1,
      },
    });

    await acquireMic({ noiseSuppression: false });
    expect(getUserMedia).toHaveBeenLastCalledWith({
      audio: {
        echoCancellation: true,
        noiseSuppression: false,
        autoGainControl: false,
        channelCount: 1,
      },
    });

    primeMic(true);
    await expect(takePrimedMic()).resolves.toBe(stream);
    expect(getUserMedia).toHaveBeenLastCalledWith({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: false,
        channelCount: 1,
      },
    });
  });
});

describe('mic owner', () => {
  it('stops the switch before the recorder takes the microphone', () => {
    let released = 0;
    const drop = holdSwitch(() => {
      released += 1;
    });
    expect(currentMicOwner()).toBe('switch');
    claimExclusive('recorder');
    expect(released).toBe(1);
    expect(currentMicOwner()).toBe('recorder');
    releaseClaim('recorder');
    drop();
    expect(currentMicOwner()).toBeNull();
  });
});

describe('mic teardown serialization', () => {
  const originalDevices = navigator.mediaDevices;

  afterEach(() => {
    Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: originalDevices });
    void takePrimedMic();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('serializes acquireMic and primeMic behind pending teardown', async () => {
    const stream = { getTracks: () => [], getAudioTracks: () => [] } as unknown as MediaStream;
    const getUserMedia = vi.fn(async () => stream);
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: { getUserMedia },
    });

    let finishClose: () => void = () => undefined;
    trackMicTeardown(
      new Promise<void>((resolve) => {
        finishClose = resolve;
      }),
    );
    expect(hasPendingMicTeardown()).toBe(true);

    primeMic(true);
    await Promise.resolve();
    await Promise.resolve();
    expect(getUserMedia).not.toHaveBeenCalled();

    finishClose();
    await expect(takePrimedMic()).resolves.toBe(stream);
    expect(getUserMedia).toHaveBeenCalledTimes(1);
    expect(hasPendingMicTeardown()).toBe(false);
  });

  it('caps pending teardown wait at 400 ms so a stuck close() never hangs startup', async () => {
    vi.useFakeTimers();
    const stream = { getTracks: () => [], getAudioTracks: () => [] } as unknown as MediaStream;
    const getUserMedia = vi.fn(async () => stream);
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: { getUserMedia },
    });

    trackMicTeardown(new Promise<void>(() => undefined));
    expect(hasPendingMicTeardown()).toBe(true);

    const pending = acquireMic({ noiseSuppression: true });
    await vi.advanceTimersByTimeAsync(399);
    expect(getUserMedia).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(1);
    await expect(pending).resolves.toBe(stream);
    expect(getUserMedia).toHaveBeenCalledTimes(1);
    expect(hasPendingMicTeardown()).toBe(false);
    await waitForMicTeardown(400);
  });
});
