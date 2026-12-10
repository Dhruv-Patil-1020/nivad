import { renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { db } from '../storage/db';
import { updateSettings } from '../storage/settings';

const pcm = vi.hoisted(() => ({
  stored: [] as number[],
  onPcm: ((_db: number, _samples: Float32Array) => undefined) as (db: number, samples: Float32Array) => void,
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
        pcm.onPcm = (_level, samples) => {
          for (const value of samples) pcm.stored.push(value);
          cb(_level, samples);
        };
        return {
          ring: () => Float32Array.from(pcm.stored),
          stop: async () => new Float32Array(),
        };
      }),
    },
  };
});

vi.mock('../audio/input/yamnetClassifier', async () => {
  const actual = await vi.importActual<typeof import('../audio/input/yamnetClassifier')>(
    '../audio/input/yamnetClassifier',
  );
  return {
    ...actual,
    ensureYamnet: vi.fn(async () => 'unavailable' as const),
    classifySlice: vi.fn(() => {
      throw new Error('YAMNet must stay out of the path when Settings turns it off');
    }),
  };
});

import { PcmCapture } from '../audio/input/pcmCapture';
import { classifySlice } from '../audio/input/yamnetClassifier';
import { useVocalSwitch } from './useVocalSwitch';

function pushBurst() {
  for (let i = 0; i < 16; i += 1) pcm.onPcm(0, new Float32Array(320).fill(0.5));
  for (let i = 0; i < 12; i += 1) pcm.onPcm(0, new Float32Array(320).fill(0));
}

describe('YAMNet switched off in Settings', () => {
  beforeEach(async () => {
    pcm.stored.length = 0;
    await db.delete();
    await db.open();
    await updateSettings({
      yamnetEnabled: false,
      personalCheckEnabled: true,
      noiseSuppression: true,
      calibration: {
        noiseFloorDb: -60,
        haPeakDb: -18,
        haMedianMs: 350,
        marginDb: 15,
        thresholdDb: -45,
        at: 1,
        device: 'vitest',
      },
    });
  });

  it('lets an unenrolled short sound reach the caregiver confirm path', async () => {
    const onSound = vi.fn();
    const { result } = renderHook(() =>
      useVocalSwitch({
        enabled: true,
        noiseSuppression: true,
        onSound,
        onSustained: () => undefined,
        onError: () => undefined,
      }),
    );
    await waitFor(() => expect(PcmCapture.start).toHaveBeenCalled());
    await waitFor(() => expect(result.current.judge.yamnetStatus).toBe('disabled'));
    result.current.mic.arm();
    pushBurst();
    await waitFor(() => expect(result.current.judge.verdict).toBe('हा: खूण केली'));
    expect(onSound).toHaveBeenCalledOnce();
    expect(classifySlice).not.toHaveBeenCalled();
    expect(result.current.judge.enrolled).toBe(0);
  });
});
