import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AudioPlaybackError } from '../audio/output/player';
import type { ClipManifest } from '../audio/output/voiceChain';
import { mr } from '../domain/strings.mr';
import { estimateMs } from '../domain/flow/timing';
import { defaultSettings } from '../storage/settings';
import { useFlowRunner, type AudioPort, type Clock } from './useFlowRunner';

const manifest: ClipManifest = { urlFor: () => null };

function clock(): Clock {
  return {
    setTimeout: (callback, ms) => window.setTimeout(callback, ms) as unknown as number,
    clearTimeout: (id) => window.clearTimeout(id),
    now: () => 1_700_000_000_000,
  };
}

function hangingAudio(): AudioPort {
  return {
    unlock: vi.fn(),
    play: vi.fn(() => new Promise<void>(() => undefined)),
    stop: vi.fn(),
    on: () => () => undefined,
  };
}

describe('useFlowRunner', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('STOP cancels timers and stops audio', async () => {
    vi.useFakeTimers();
    const audio = hangingAudio();
    const stop = vi.mocked(audio.stop);
    const snapshot = {
      items: [],
      settings: { ...defaultSettings, responseMode: 'touch' as const },
    };
    const { result } = renderHook(() =>
      useFlowRunner({ snapshot, audio, clock: clock(), manifest, search: '' }),
    );

    expect(result.current.state.kind).toBe('prompt');
    stop.mockClear();
    act(() => result.current.stop());
    expect(stop).toHaveBeenCalled();
    expect(result.current.state.kind).toBe('stopped');
    expect(result.current.audioState).toBe('idle');

    await act(async () => {
      await vi.advanceTimersByTimeAsync(30_000);
    });
    expect(result.current.state.kind).toBe('stopped');
  });

  it('AUDIO_ERROR continues after the estimated wait', async () => {
    vi.useFakeTimers();
    const audio: AudioPort = {
      unlock: vi.fn(),
      play: vi.fn(() => Promise.reject(new AudioPlaybackError('decode'))),
      stop: vi.fn(),
      on: () => () => undefined,
    };
    const snapshot = {
      items: [],
      settings: {
        ...defaultSettings,
        responseMode: 'touch' as const,
        promptRecording: new Blob(['voice'], { type: 'audio/webm' }),
      },
    };
    const { result } = renderHook(() =>
      useFlowRunner({ snapshot, audio, clock: clock(), manifest, search: '' }),
    );

    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(audio.play).toHaveBeenCalled();
    expect(result.current.state).toMatchObject({ kind: 'prompt', audioFailed: true });
    expect(result.current.caption).toBe(mr['err.clip']);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(estimateMs(mr['prompt.what']));
    });
    expect(result.current.state.kind).toBe('scan');
  });
});
