import { renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { claimExclusive, releaseClaim } from '../audio/input/micOwner';

vi.mock('../audio/input/micStream', async () => {
  const actual = await vi.importActual<typeof import('../audio/input/micStream')>('../audio/input/micStream');
  return {
    ...actual,
    acquireMic: vi.fn(async () => ({ getTracks: () => [{ stop() {} }] })),
    releaseStream: vi.fn(),
    takePrimedMic: () => null,
  };
});

vi.mock('../audio/input/levelMeter', () => ({
  startLevelMeter: vi.fn(() => () => undefined),
  visualLevel: () => 0,
}));

vi.mock('../storage/settings', () => ({
  getSettings: vi.fn(async () => ({
    calibration: { noiseFloorDb: -60, marginDb: 15 },
    noiseSuppression: true,
  })),
}));

import { startLevelMeter } from '../audio/input/levelMeter';
import { acquireMic } from '../audio/input/micStream';
import { useVocalSwitch } from './useVocalSwitch';

describe('useVocalSwitch drawer handoff', () => {
  beforeEach(() => {
    vi.mocked(acquireMic).mockClear();
    vi.mocked(startLevelMeter).mockClear();
  });

  it('reacquires the mic after the Today drawer releases it and hears the next burst', async () => {
    let onFrame: (frame: { t: number; db: number }) => void = () => undefined;
    vi.mocked(startLevelMeter).mockImplementation((_stream, callback) => {
      onFrame = callback;
      return () => undefined;
    });
    const onSound = vi.fn();
    const { result, rerender } = renderHook(
      ({ suspended, micEpoch }: { suspended: boolean; micEpoch: number }) =>
        useVocalSwitch({
          enabled: true,
          suspended,
          micEpoch,
          noiseSuppression: true,
          onSound,
          onSustained: () => undefined,
          onError: () => undefined,
        }),
      { initialProps: { suspended: false, micEpoch: 0 } },
    );

    await waitFor(() => expect(acquireMic).toHaveBeenCalledTimes(1));
    result.current.mic.arm();

    rerender({ suspended: true, micEpoch: 0 });
    claimExclusive('recorder');
    releaseClaim('recorder');

    rerender({ suspended: false, micEpoch: 1 });
    await waitFor(() => expect(acquireMic).toHaveBeenCalledTimes(2));

    for (let t = 0; t <= 300; t += 20) onFrame({ t, db: -20 });
    for (let t = 320; t <= 520; t += 20) onFrame({ t, db: -80 });
    expect(onSound).toHaveBeenCalled();
  });
});
