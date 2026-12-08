import { renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { claimExclusive, currentMicOwner, releaseClaim } from '../audio/input/micOwner';

const pcm = vi.hoisted(() => ({
  stored: [] as number[],
  onPcm: ((_db: number, _samples: Float32Array) => undefined) as (db: number, samples: Float32Array) => void,
  onLevel: null as ((frame: { t: number; db: number }) => void) | null,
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
          ring: () => Float32Array.from(pcm.stored),
          stop: vi.fn(async () => new Float32Array()),
        };
      }),
    },
  };
});

vi.mock('../audio/input/levelMeter', async () => {
  const actual = await vi.importActual<typeof import('../audio/input/levelMeter')>('../audio/input/levelMeter');
  return {
    ...actual,
    startLevelMeter: vi.fn((_stream: MediaStream, onFrame: (frame: { t: number; db: number }) => void) => {
      pcm.onLevel = onFrame;
      return () => undefined;
    }),
  };
});

vi.mock('../audio/input/yamnetClassifier', async () => {
  const actual = await vi.importActual<typeof import('../audio/input/yamnetClassifier')>(
    '../audio/input/yamnetClassifier',
  );
  return {
    ...actual,
    ensureYamnet: vi.fn(async () => 'ready' as const),
    classifySlice: vi.fn(() => ({ status: 'unavailable' as const, top: [], topClass: null, rejected: false, fault: 'model' as const })),
  };
});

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

import { startLevelMeter } from '../audio/input/levelMeter';
import { PcmCapture } from '../audio/input/pcmCapture';
import { classifySlice, ensureYamnet } from '../audio/input/yamnetClassifier';
import { acquireMic, releaseStream } from '../audio/input/micStream';
import { useVocalSwitch } from './useVocalSwitch';

const unavailable = { status: 'unavailable' as const, top: [], topClass: null, rejected: false, fault: 'model' as const };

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
    pcm.stored.length = 0;
    pcm.onLevel = null;
    vi.mocked(acquireMic).mockImplementation(async () => ({ getTracks: () => [{ stop() {} }] }) as MediaStream);
    vi.mocked(classifySlice).mockReturnValue(unavailable);
    vi.mocked(ensureYamnet).mockResolvedValue('ready');
    vi.mocked(releaseStream).mockClear();
    vi.mocked(PcmCapture.start).mockClear();
    vi.mocked(PcmCapture.start).mockImplementation(async (_stream, onLevel) => {
      pcm.onPcm = (db, samples) => {
        for (const value of samples) pcm.stored.push(value);
        onLevel?.(db, samples);
      };
      return {
        ring: () => Float32Array.from(pcm.stored),
        stop: vi.fn(async () => new Float32Array()),
      } as unknown as Awaited<ReturnType<typeof PcmCapture.start>>;
    });
  });

  it('reacquires the mic after the Today drawer releases it and hears the next burst', async () => {
    vi.mocked(classifySlice).mockReturnValue({
      status: 'ready',
      top: [{ label: 'Speech', score: 0.8 }],
      topClass: 'Speech',
      rejected: false,
      fault: 'none',
    });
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
      fault: 'none',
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

  it('does not ring a sustained cough or television bed, and does ring sustained speech', async () => {
    vi.mocked(classifySlice).mockReturnValue({
      status: 'ready',
      top: [{ label: 'Television', score: 0.8 }],
      topClass: 'Television',
      rejected: true,
      fault: 'none',
    });
    const rejected = vi.fn();
    const first = renderHook(() => useVocalSwitch(hookProps({ onLongSound: rejected })));
    await waitFor(() => expect(PcmCapture.start).toHaveBeenCalled());
    first.result.current.mic.arm();
    push('loud', 110);
    expect(rejected).not.toHaveBeenCalled();
    first.unmount();

    pcm.stored.length = 0;
    vi.mocked(classifySlice).mockReturnValue({
      status: 'ready',
      top: [{ label: 'Speech', score: 0.9 }],
      topClass: 'Speech',
      rejected: false,
      fault: 'none',
    });
    const accepted = vi.fn();
    const second = renderHook(() => useVocalSwitch(hookProps({ onLongSound: accepted })));
    await waitFor(() => expect(PcmCapture.start).toHaveBeenCalledTimes(2));
    second.result.current.mic.arm();
    push('loud', 110);
    expect(accepted).toHaveBeenCalled();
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

  it('does not open a choice when PCM capture is missing', async () => {
    vi.mocked(PcmCapture.start).mockRejectedValueOnce(new Error('pcm'));
    const onSound = vi.fn();
    const { result } = renderHook(() => useVocalSwitch(hookProps({ onSound })));
    await waitFor(() => expect(startLevelMeter).toHaveBeenCalled());
    result.current.mic.arm();
    for (let t = 0; t <= 320; t += 20) pcm.onLevel?.({ t, db: -20 });
    for (let t = 340; t <= 700; t += 20) pcm.onLevel?.({ t, db: -80 });
    await waitFor(() => expect(result.current.judge.verdict).toBe('गाळण उपलब्ध नाही'));
    expect(onSound).not.toHaveBeenCalled();
    expect(classifySlice).not.toHaveBeenCalled();
    expect(result.current.judge.yamnetStatus).toBe('unavailable');
  });

  it('does not open a choice when YAMNet returns no classes', async () => {
    vi.mocked(classifySlice).mockReturnValue({
      status: 'unavailable',
      top: [],
      topClass: null,
      rejected: false,
      fault: 'empty',
    });
    const onSound = vi.fn();
    const { result } = renderHook(() => useVocalSwitch(hookProps({ onSound })));
    await waitFor(() => expect(PcmCapture.start).toHaveBeenCalled());
    result.current.mic.arm();
    push('loud', 16);
    push('quiet', 12);
    await waitFor(() => expect(result.current.judge.verdict).toBe('गाळण उपलब्ध नाही'));
    expect(onSound).not.toHaveBeenCalled();
    expect(result.current.judge.yamnetStatus).toBe('unavailable');
  });

  it('does not ring the call bell from a burst when YAMNet has faulted', async () => {
    vi.mocked(ensureYamnet).mockResolvedValue('unavailable');
    const onLongSound = vi.fn();
    const onSound = vi.fn();
    const { result } = renderHook(() => useVocalSwitch(hookProps({ onSound, onLongSound })));
    await waitFor(() => expect(result.current.judge.yamnetStatus).toBe('unavailable'));
    result.current.mic.arm();
    push('loud', 110);
    expect(onLongSound).not.toHaveBeenCalled();
    expect(onSound).not.toHaveBeenCalled();
  });
});
