import { renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { claimExclusive, currentMicOwner, releaseClaim } from '../audio/input/micOwner';

const pcm = vi.hoisted(() => ({
  onPcm: ((_db: number, _samples: Float32Array) => undefined) as (db: number, samples: Float32Array) => void,
}));

vi.mock('../audio/input/micStream', async () => {
  const actual = await vi.importActual<typeof import('../audio/input/micStream')>('../audio/input/micStream');
  return {
    ...actual,
    acquireMic: vi.fn(async () => ({ getTracks: () => [{ stop() {} }] })),
    releaseStream: vi.fn(),
    takePrimedMic: () => null,
  };
});

vi.mock('../audio/input/pcmCapture', async () => {
  const actual = await vi.importActual<typeof import('../audio/input/pcmCapture')>('../audio/input/pcmCapture');
  return {
    ...actual,
    PcmCapture: {
      start: vi.fn(async (_stream: MediaStream, cb: (db: number, samples: Float32Array) => void) => {
        pcm.onPcm = cb;
        return {
          ring: () => new Float32Array(actual.SLICE_SAMPLES),
          stop: vi.fn(async () => new Float32Array()),
        };
      }),
    },
  };
});

vi.mock('../audio/input/yamnetClassifier', () => ({
  ensureYamnet: vi.fn(async () => 'ready'),
  classifySlice: vi.fn(() => ({ status: 'unavailable', top: [], topClass: null, rejected: false })),
  unavailableReading: () => ({ status: 'unavailable', top: [], topClass: null, rejected: false }),
  resetYamnetForTests: () => undefined,
}));

vi.mock('../storage/enrollment', async () => {
  const actual = await vi.importActual<typeof import('../storage/enrollment')>('../storage/enrollment');
  return {
    ...actual,
    getEnrollment: vi.fn(async () => null),
    saveNoiseFloor: vi.fn(async () => undefined),
  };
});

vi.mock('../storage/settings', () => ({
  getSettings: vi.fn(async () => ({
    calibration: { noiseFloorDb: -60, marginDb: 15 },
    noiseSuppression: true,
    yamnetEnabled: true,
    personalCheckEnabled: true,
    personalThresholdOffset: 0,
  })),
}));

import { PcmCapture } from '../audio/input/pcmCapture';
import { classifySlice } from '../audio/input/yamnetClassifier';
import { acquireMic, releaseStream } from '../audio/input/micStream';
import { useVocalSwitch } from './useVocalSwitch';

const unavailable = { status: 'unavailable' as const, top: [], topClass: null, rejected: false };

function push(kind: 'loud' | 'quiet', frames: number) {
  const sample = kind === 'loud' ? 0.5 : 0;
  for (let i = 0; i < frames; i += 1) pcm.onPcm(0, new Float32Array(320).fill(sample));
}

function hookProps(extra: { suspended?: boolean; micEpoch?: number; onSound?: () => void; onLongSound?: () => void } = {}) {
  return {
    enabled: true,
    suspended: extra.suspended ?? false,
    micEpoch: extra.micEpoch ?? 0,
    noiseSuppression: true,
    onSound: extra.onSound ?? vi.fn(),
    onSustained: () => undefined,
    onLongSound: extra.onLongSound,
    onError: () => undefined,
  };
}

describe('useVocalSwitch', () => {
  beforeEach(() => {
    vi.mocked(acquireMic).mockImplementation(async () => ({ getTracks: () => [{ stop() {} }] }) as MediaStream);
    vi.mocked(classifySlice).mockReturnValue(unavailable);
    vi.mocked(releaseStream).mockClear();
    vi.mocked(PcmCapture.start).mockClear();
  });

  it('reacquires the mic after the Today drawer releases it and hears the next burst', async () => {
    const onSound = vi.fn();
    const { result, rerender } = renderHook(
      ({ suspended, micEpoch }: { suspended: boolean; micEpoch: number }) =>
        useVocalSwitch(hookProps({ suspended, micEpoch, onSound })),
      { initialProps: { suspended: false, micEpoch: 0 } },
    );

    await waitFor(() => expect(PcmCapture.start).toHaveBeenCalledTimes(1));
    result.current.mic.arm();

    rerender({ suspended: true, micEpoch: 0 });
    claimExclusive('recorder');
    releaseClaim('recorder');

    rerender({ suspended: false, micEpoch: 1 });
    await waitFor(() => expect(PcmCapture.start).toHaveBeenCalledTimes(2));

    push('loud', 16);
    push('quiet', 12);
    expect(onSound).toHaveBeenCalled();
  });

  it('drops a burst when the top class is a cough', async () => {
    vi.mocked(classifySlice).mockReturnValue({
      status: 'ready',
      top: [{ label: 'Cough', score: 0.9 }],
      topClass: 'Cough',
      rejected: true,
    });
    const onSound = vi.fn();
    const { result } = renderHook(() => useVocalSwitch(hookProps({ onSound })));
    await waitFor(() => expect(PcmCapture.start).toHaveBeenCalled());
    result.current.mic.arm();
    push('loud', 16);
    push('quiet', 12);
    await waitFor(() => expect(result.current.judge.verdict).toBe('खोकला: नाकारलं'));
    expect(onSound).not.toHaveBeenCalled();
  });

  it('forwards a long हा without asking the cascade to accept it', async () => {
    vi.mocked(classifySlice).mockReturnValue({
      status: 'ready',
      top: [{ label: 'Cough', score: 0.9 }],
      topClass: 'Cough',
      rejected: true,
    });
    const onSound = vi.fn();
    const onLongSound = vi.fn();
    const { result } = renderHook(() => useVocalSwitch(hookProps({ onSound, onLongSound })));
    await waitFor(() => expect(PcmCapture.start).toHaveBeenCalled());
    result.current.mic.arm();
    push('loud', 110);
    expect(onLongSound).toHaveBeenCalled();
    expect(onSound).not.toHaveBeenCalled();
  });

  it('releases the mic if unmounted while getUserMedia is still pending', async () => {
    let resolveMic: (stream: MediaStream) => void = () => undefined;
    vi.mocked(acquireMic).mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveMic = resolve;
        }),
    );
    const { unmount } = renderHook(() => useVocalSwitch(hookProps()));
    await waitFor(() => expect(acquireMic).toHaveBeenCalled());
    expect(currentMicOwner()).toBe('switch');
    unmount();
    expect(currentMicOwner()).toBeNull();
    const stream = { getTracks: () => [{ stop() {} }] } as unknown as MediaStream;
    resolveMic(stream);
    await waitFor(() => expect(releaseStream).toHaveBeenCalledWith(stream));
    expect(PcmCapture.start).not.toHaveBeenCalled();
  });
});
