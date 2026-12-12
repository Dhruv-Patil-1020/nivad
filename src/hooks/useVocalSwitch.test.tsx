import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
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
    acquireMic: vi.fn(async () => {
      const track = { readyState: 'live', muted: false, enabled: true, stop() {} };
      return { getTracks: () => [track], getAudioTracks: () => [track] };
    }),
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
import { sharedPlayer } from '../audio/output/player';
import { getEnrollment } from '../storage/enrollment';
import * as acousticEmbed from '../audio/input/acousticEmbed';
import { useVocalSwitch } from './useVocalSwitch';
import { vocalListenReady } from '../audio/input/micFreshness';

const unavailable = { status: 'unavailable' as const, top: [], topClass: null, rejected: false, fault: 'model' as const };

function pushDb(db: number, frames: number) {
  const sample = db <= -120 ? 0 : 10 ** (db / 20);
  for (let i = 0; i < frames; i += 1) pcm.onPcm(0, new Float32Array(320).fill(sample));
}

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
    vi.mocked(acquireMic).mockImplementation(async () => {
      const track = { readyState: 'live', muted: false, enabled: true, stop() {} };
      return { getTracks: () => [track], getAudioTracks: () => [track] } as MediaStream;
    });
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

  it('does not go ready or admit PCM when getAudioTracks is empty, then recovers on a live track', async () => {
    const track = { readyState: 'live', muted: false, enabled: true, stop() {} };
    let tracks: Array<{ readyState: string; muted: boolean; enabled: boolean; stop: () => void }> = [];
    vi.mocked(classifySlice).mockReturnValue({
      status: 'ready',
      top: [{ label: 'Speech', score: 0.9 }],
      topClass: 'Speech',
      rejected: false,
      fault: 'none',
    });
    vi.mocked(acquireMic).mockImplementation(
      async () => ({ getTracks: () => tracks, getAudioTracks: () => tracks }) as unknown as MediaStream,
    );
    const onSound = vi.fn();
    const { result } = renderHook(() => useVocalSwitch(hookProps({ onSound })));
    await waitFor(() => expect(PcmCapture.start).toHaveBeenCalled());
    act(() => {
      result.current.mic.arm();
    });
    await act(async () => {
      push('loud', 16);
      push('quiet', 12);
    });
    expect(result.current.listenGate.fresh).toBe(false);
    expect(result.current.listenGate.trackLive).toBe(false);
    expect(result.current.listenGate.accepting).toBe(false);
    expect(result.current.readLevel()).toBe(0);
    expect(onSound).not.toHaveBeenCalled();
    tracks = [track];
    await act(async () => {
      push('loud', 16);
      push('quiet', 12);
    });
    expect(result.current.listenGate.fresh).toBe(true);
    expect(result.current.listenGate.trackLive).toBe(true);
    expect(onSound).toHaveBeenCalled();
  });

  it('rejects a burst whose track ends during classification', async () => {
    const track = { readyState: 'live', muted: false, enabled: true, stop() {} };
    vi.mocked(acquireMic).mockImplementation(
      async () =>
        ({
          getTracks: () => [track],
          getAudioTracks: () => [track],
        }) as unknown as MediaStream,
    );
    vi.mocked(classifySlice).mockImplementation(() => {
      track.readyState = 'ended';
      return {
        status: 'ready',
        top: [{ label: 'Speech', score: 0.9 }],
        topClass: 'Speech',
        rejected: false,
        fault: 'none',
      };
    });
    const onSound = vi.fn();
    const { result } = renderHook(() => useVocalSwitch(hookProps({ onSound })));
    await waitFor(() => expect(PcmCapture.start).toHaveBeenCalled());
    act(() => {
      result.current.mic.arm();
    });
    push('loud', 16);
    push('quiet', 12);
    expect(onSound).not.toHaveBeenCalled();
    expect(result.current.listenGate.fresh).toBe(false);
    expect(result.current.readLevel()).toBe(0);
  });

  it('does not admit a personal match of 1.000 / 0.950 when YAMNet is unavailable', async () => {
    vi.spyOn(acousticEmbed, 'topKCosineScore').mockReturnValue(1);
    vi.mocked(getEnrollment).mockResolvedValue({
      id: 'primary',
      threshold: 0.95,
      sampleCount: 5,
      takes: Array.from({ length: 5 }, () => ({ embedding: [1, 0], peakDb: -12, at: 1 })),
    });
    vi.mocked(ensureYamnet).mockResolvedValue('unavailable');
    vi.mocked(classifySlice).mockReturnValue({
      status: 'unavailable',
      top: [],
      topClass: null,
      rejected: false,
      fault: 'model',
    });
    const onSound = vi.fn();
    const { result } = renderHook(() => useVocalSwitch(hookProps({ onSound })));
    await waitFor(() => expect(result.current.judge.yamnetStatus).toBe('unavailable'));
    act(() => {
      result.current.mic.arm();
    });
    push('loud', 16);
    push('quiet', 12);
    await waitFor(() => expect(result.current.judge.verdict).toBe('गाळण उपलब्ध नाही'));
    expect(onSound).not.toHaveBeenCalled();
    expect(result.current.judge.personalScore).toBe(1);
    expect(result.current.judge.personalThreshold).toBe(0.95);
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

  it.each(['touch', 'close_mic'] as const)('clears quiet-room lockout when switching to %s', async (mode) => {
    const { result, rerender } = renderHook((quiet: boolean) => useVocalSwitch({
      ...hookProps(),
      enabled: quiet || mode !== 'touch',
      micPreset: quiet || mode === 'touch' ? 'quiet_room' : mode,
    }), { initialProps: true as boolean });
    await waitFor(() => expect(result.current.track).not.toBeNull());
    act(() => {
      result.current.mic.arm();
      pushDb(-26, 170);
    });
    expect(result.current.lockoutReason).toBe('ambient_noise_lockout');
    rerender(false);
    expect(result.current.lockoutReason).toBeNull();
  });

  it('fails closed on sustained loud ambient noise with 0 admitted false choices', async () => {
    vi.mocked(classifySlice).mockReturnValue({
      status: 'ready',
      top: [{ label: 'Speech', score: 0.9 }],
      topClass: 'Speech',
      rejected: false,
      fault: 'none',
    });
    const onSound = vi.fn();
    const { result } = renderHook(() => useVocalSwitch(hookProps({ onSound })));
    await waitFor(() => expect(result.current.track).not.toBeNull());
    act(() => {
      result.current.mic.arm();
    });
    // 3.4s of loud -26 dBFS ambient noise in quiet_room mode -> ambient_noise_lockout
    await act(async () => {
      pushDb(-26, 170);
    });
    expect(result.current.lockoutReason).toBe('ambient_noise_lockout');
    expect(result.current.listenGate.accepting).toBe(false);
    expect(onSound).not.toHaveBeenCalled();

    // Subsequent burst while locked out admits 0 choices
    await act(async () => {
      pushDb(-70, 30);
      pushDb(-14, 16);
      pushDb(-70, 12);
    });
    expect(onSound).not.toHaveBeenCalled();
  });

  it('close_mic rejects distant room chatter (-26 dBFS near -35 dBFS floor) and admits near-field हा (-14 dBFS)', async () => {
    vi.mocked(getEnrollment).mockResolvedValue(null);
    vi.mocked(classifySlice).mockReturnValue({
      status: 'ready',
      top: [{ label: 'Speech', score: 0.9 }],
      topClass: 'Speech',
      rejected: false,
      fault: 'none',
    });
    const onSound = vi.fn();
    const { result } = renderHook(() =>
      useVocalSwitch({
        ...hookProps({ onSound }),
        micPreset: 'close_mic',
      }),
    );
    await waitFor(() => expect(result.current.track).not.toBeNull());
    act(() => {
      result.current.mic.arm();
    });
    // Warm up live hall floor at -35 dBFS, then feed -26 dBFS distant chatter -> rejected
    await act(async () => {
      pushDb(-35, 30);
      pushDb(-26, 16);
      pushDb(-35, 16);
    });
    expect(onSound).not.toHaveBeenCalled();
    expect(result.current.lockoutReason).toBeNull();

    // Feed strong near-field हा at -14 dBFS (+21 dB over -35 dBFS floor) -> admitted
    await act(async () => {
      pushDb(-14, 16);
      pushDb(-35, 12);
    });
    expect(onSound).toHaveBeenCalledTimes(1);
  });

  it('stopNow() tears down tracks and capture immediately before unmount, stays idempotent, and serializes restart', async () => {
    const stopTrack = vi.fn();
    let resolveCaptureStop: () => void = () => undefined;
    const captureStop = vi.fn(
      () =>
        new Promise<Float32Array>((resolve) => {
          resolveCaptureStop = () => resolve(new Float32Array());
        }),
    );
    vi.mocked(acquireMic).mockImplementation(async () => {
      const track = { readyState: 'live', muted: false, enabled: true, stop: stopTrack };
      return { getTracks: () => [track], getAudioTracks: () => [track] } as unknown as MediaStream;
    });
    vi.mocked(PcmCapture.start).mockImplementationOnce(async (_stream, onLevel) => {
      pcm.onPcm = (db, samples) => onLevel?.(db, samples);
      return {
        ring: () => new Float32Array(),
        stop: captureStop,
      } as unknown as Awaited<ReturnType<typeof PcmCapture.start>>;
    });

    const ensureRunningSpy = vi.spyOn(sharedPlayer(), 'ensureRunning');
    const first = renderHook(() => useVocalSwitch(hookProps()));
    await waitFor(() => expect(PcmCapture.start).toHaveBeenCalledTimes(1));
    expect(ensureRunningSpy).toHaveBeenCalledTimes(1);

    // Immediate teardown happens synchronously on stopNow() before React unmount.
    act(() => {
      first.result.current.stopNow();
    });
    expect(releaseStream).toHaveBeenCalledTimes(1);
    expect(captureStop).toHaveBeenCalledTimes(1);
    expect(currentMicOwner()).toBeNull();

    // Unmount fallback after stopNow() is idempotent and does not double-stop capture.
    first.unmount();
    expect(releaseStream).toHaveBeenCalledTimes(1);
    expect(captureStop).toHaveBeenCalledTimes(1);

    // Back-to-back Start serializes behind the pending capture.stop() teardown.
    const second = renderHook(() => useVocalSwitch(hookProps()));
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(acquireMic).toHaveBeenCalledTimes(1);

    resolveCaptureStop();
    await waitFor(() => expect(acquireMic).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(PcmCapture.start).toHaveBeenCalledTimes(2));
    second.unmount();
    ensureRunningSpy.mockRestore();
  });
});

describe('microphone freshness watchdog', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  async function mounted() {
    vi.useFakeTimers();
    const onSound = vi.fn();
    const onCandidate = vi.fn();
    const hook = renderHook(() => useVocalSwitch({ ...hookProps({ onSound }), onCandidate }));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(PcmCapture.start).toHaveBeenCalled();
    act(() => {
      hook.result.current.mic.arm();
    });
    return { ...hook, onSound, onCandidate };
  }

  async function frames(kind: 'loud' | 'quiet', count: number) {
    await act(async () => {
      push(kind, count);
    });
  }

  it('stays unready when no frames arrive, then marks the first frame and keeps going', async () => {
    const { result } = await mounted();
    expect(result.current.listenGate.fresh).toBe(false);
    expect(result.current.liveFrames).toBe(false);
    await frames('quiet', 1);
    expect(result.current.listenGate.fresh).toBe(true);
    expect(result.current.listenGate.accepting).toBe(true);
    await frames('quiet', 4);
    expect(result.current.listenGate.fresh).toBe(true);
    expect(result.current.liveFrames).toBe(true);
  });

  it('clears and disarms when frames stop, even with no further callbacks, then recovers', async () => {
    const { result, onSound } = await mounted();
    await frames('quiet', 2);
    expect(result.current.listenGate.fresh).toBe(true);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(600);
    });
    expect(result.current.listenGate.fresh).toBe(false);
    expect(result.current.listenGate.accepting).toBe(false);
    expect(result.current.liveFrames).toBe(false);
    expect(result.current.readLevel()).toBe(0);
    expect(onSound).not.toHaveBeenCalled();
    await frames('loud', 16);
    await frames('quiet', 12);
    expect(result.current.listenGate.fresh).toBe(true);
    expect(result.current.listenGate.accepting).toBe(true);
  });

  it('drops a muted track and a lost microphone owner', async () => {
    vi.useFakeTimers();
    vi.mocked(acquireMic).mockImplementation(async () =>
      ({
        getTracks: () => [{ stop() {} }],
        getAudioTracks: () => [{ readyState: 'live', muted: true, enabled: true, stop() {} }],
      }) as unknown as MediaStream,
    );
    const muted = renderHook(() => useVocalSwitch(hookProps()));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    act(() => {
      muted.result.current.mic.arm();
    });
    await act(async () => {
      push('loud', 4);
    });
    expect(muted.result.current.listenGate.fresh).toBe(false);
    expect(muted.result.current.listenGate.accepting).toBe(false);
    muted.unmount();

    vi.mocked(acquireMic).mockImplementation(async () => {
      const track = { readyState: 'live', muted: false, enabled: true, stop() {} };
      return { getTracks: () => [track], getAudioTracks: () => [track] } as MediaStream;
    });
    const { result } = await mounted();
    await frames('quiet', 1);
    claimExclusive('recorder');
    await act(async () => {
      await vi.advanceTimersByTimeAsync(150);
    });
    expect(result.current.listenGate.owned).toBe(false);
    expect(result.current.listenGate.accepting).toBe(false);
    releaseClaim('recorder');
  });

  it('ignores frames from the previous microphone epoch', async () => {
    vi.useFakeTimers();
    const hook = renderHook(
      ({ micEpoch }: { micEpoch: number }) => useVocalSwitch(hookProps({ micEpoch })),
      { initialProps: { micEpoch: 0 } },
    );
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    const stalePush = pcm.onPcm;
    await act(async () => {
      push('quiet', 1);
    });
    expect(hook.result.current.listenGate.fresh).toBe(true);
    hook.rerender({ micEpoch: 1 });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    stalePush(0, new Float32Array(320));
    expect(hook.result.current.listenGate.epochCurrent).toBe(true);
    expect(hook.result.current.listenGate.fresh).toBe(false);
  });

  it('drops an ended track and admits again when the track is live', async () => {
    vi.useFakeTimers();
    const track = { readyState: 'live', muted: false, enabled: true, stop() {} };
    vi.mocked(acquireMic).mockImplementation(
      async () => ({ getTracks: () => [track], getAudioTracks: () => [track] }) as unknown as MediaStream,
    );
    const { result } = await mounted();
    await frames('quiet', 1);
    expect(result.current.listenGate.fresh).toBe(true);
    track.readyState = 'ended';
    await frames('quiet', 1);
    expect(result.current.listenGate.trackLive).toBe(false);
    expect(result.current.listenGate.accepting).toBe(false);
    expect(result.current.readLevel()).toBe(0);
    track.readyState = 'live';
    await frames('quiet', 1);
    expect(result.current.listenGate.fresh).toBe(true);
    expect(result.current.listenGate.trackLive).toBe(true);
  });

  it('holds the playback tail from playback start until 400 ms after the clip ends', async () => {
    const playing: Array<() => void> = [];
    const ended: Array<() => void> = [];
    const player = sharedPlayer();
    const spy = vi.spyOn(player, 'on').mockImplementation((event, listener) => {
      if (event === 'playing') playing.push(listener);
      if (event === 'ended') ended.push(listener);
      return () => undefined;
    });
    const { result } = await mounted();
    expect(result.current.playbackTail).toBe(false);
    await act(async () => {
      for (const listener of playing) listener();
    });
    expect(result.current.playbackTail).toBe(true);
    await act(async () => {
      for (const listener of ended) listener();
    });
    expect(result.current.playbackTail).toBe(true);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(399);
    });
    expect(result.current.playbackTail).toBe(true);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1);
    });
    expect(result.current.playbackTail).toBe(false);
    spy.mockRestore();
  });

  it('requires every listening condition before आता खूण करा', () => {
    const base = {
      micOwned: true,
      epochCurrent: true,
      trackLive: true,
      framesFresh: true,
      listeningWindow: true,
      filterReady: true,
      playbackTailClear: true,
      pendingDecision: false,
      captureFailed: false,
    };
    expect(vocalListenReady(base)).toBe(true);
    expect(vocalListenReady({ ...base, pendingDecision: true })).toBe(false);
    expect(vocalListenReady({ ...base, playbackTailClear: false })).toBe(false);
    expect(vocalListenReady({ ...base, framesFresh: false })).toBe(false);
    expect(vocalListenReady({ ...base, captureFailed: true })).toBe(false);
    expect(vocalListenReady({ ...base, trackLive: false })).toBe(false);
    expect(vocalListenReady({ ...base, micOwned: false })).toBe(false);
    expect(vocalListenReady({ ...base, epochCurrent: false })).toBe(false);
    expect(vocalListenReady({ ...base, listeningWindow: false })).toBe(false);
    expect(vocalListenReady({ ...base, filterReady: false })).toBe(false);
  });
});
