import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AudioPlaybackError } from '../audio/output/player';
import type { ClipManifest } from '../audio/output/voiceChain';
import { mr } from '../domain/strings.mr';
import { estimateMs } from '../domain/flow/timing';
import { defaultSettings } from '../storage/settings';
import type { Item } from '../domain/types';
import { shouldForwardLongHa, useFlowRunner, type AudioPort, type Clock, type MicPort, type SpeechPort } from './useFlowRunner';
import { buildFlowContext } from '../domain/flow/options';
import { initialState, reduce } from '../domain/flow/machine';

const manifest: ClipManifest = { urlFor: () => null };

function clock(): Clock {
  return {
    setTimeout: (callback, ms) => window.setTimeout(callback, ms) as unknown as number,
    clearTimeout: (id) => window.clearTimeout(id),
    now: () => 1_700_000_000_000,
  };
}

const quietSpeech: SpeechPort = {
  speak: () => Promise.resolve(),
  cancel() {},
  marathiAvailable: () => Promise.resolve(false),
};

function hangingAudio(): AudioPort {
  return {
    unlock: vi.fn(),
    play: vi.fn(() => new Promise<void>(() => undefined)),
    stop: vi.fn(),
    on: () => () => undefined,
  };
}

describe('long हा forwarding', () => {
  it('forwards only while तातडीचं is the offered option', () => {
    const ctx = buildFlowContext({
      items: [
        {
          id: 'stick',
          categoryId: 'needs',
          labelMr: 'काठी',
          defaultOrder: 0,
          archived: false,
          createdAt: 0,
          updatedAt: 0,
        },
      ],
      responseMode: 'voice',
      cycles: 1,
      itemsPerPage: 4,
      listenMs: 2500,
    });
    const urgent = reduce(reduce(initialState, { type: 'START' }, ctx), { type: 'CLIP_ENDED' }, ctx);
    expect(shouldForwardLongHa(urgent, ctx, false)).toBe(true);
    expect(shouldForwardLongHa(urgent, ctx, true)).toBe(false);
    const needs = reduce(urgent, { type: 'TOUCH_SELECT', optionId: 'needs' }, ctx);
    expect(shouldForwardLongHa(needs, ctx, false)).toBe(false);
  });
});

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
      useFlowRunner({ snapshot, audio, speech: quietSpeech, clock: clock(), manifest, search: '' }),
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
      useFlowRunner({ snapshot, audio, speech: quietSpeech, clock: clock(), manifest, search: '' }),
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

  it('arms the microphone only while listening or confirming, and ignores SOUND during speech', async () => {
    vi.useFakeTimers();
    const calls: string[] = [];
    const mic: MicPort = {
      arm() {
        calls.push('arm');
      },
      disarm() {
        calls.push('disarm');
      },
    };
    const stick: Item = {
      id: 'stick',
      categoryId: 'needs',
      labelMr: 'काठी',
      defaultOrder: 0,
      archived: false,
      createdAt: 0,
      updatedAt: 0,
    };
    const snapshot = { items: [stick], settings: { ...defaultSettings, responseMode: 'voice' as const } };
    const timers = clock();
    const { result } = renderHook(() =>
      useFlowRunner({
        snapshot,
        audio: hangingAudio(),
        speech: quietSpeech,
        clock: timers,
        manifest,
        mic,
        search: '?testTiming=1&mode=voice',
      }),
    );

    expect(result.current.state.kind).toBe('prompt');
    expect(calls).toEqual(['disarm']);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(300);
    });
    expect(result.current.state).toMatchObject({ kind: 'scan', phase: 'speaking' });
    act(() => {
      result.current.dispatch({ type: 'SOUND' });
    });
    expect(result.current.state).toMatchObject({ kind: 'scan', phase: 'speaking' });
    expect(calls.filter((call) => call === 'arm')).toEqual([]);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(300);
    });
    expect(result.current.state).toMatchObject({ kind: 'scan', phase: 'listening' });
    expect(calls.at(-1)).toBe('arm');

    act(() => {
      result.current.select('needs');
    });
    expect(result.current.state).toMatchObject({ kind: 'scan', level: 'item', phase: 'speaking' });
    expect(calls.at(-1)).toBe('disarm');

    await act(async () => {
      await vi.advanceTimersByTimeAsync(300);
    });
    expect(result.current.state).toMatchObject({ level: 'item', phase: 'listening' });
    expect(calls.at(-1)).toBe('arm');

    act(() => {
      result.current.select('stick');
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(600);
    });
    expect(result.current.state.kind).toBe('readback');
    await act(async () => {
      await vi.advanceTimersByTimeAsync(300);
    });
    expect(result.current.state.kind).toBe('confirm');
    expect(calls.at(-1)).toBe('arm');
    expect(result.current.ctx?.responseMode).toBe('voice-caregiver-confirm');

    act(() => {
      result.current.dispatch({ type: 'SOUND' });
    });
    expect(result.current.state).toMatchObject({
      kind: 'confirm',
      heardHa: true,
      ignoredConfirmSounds: 1,
    });
    expect(calls.at(-1)).toBe('arm');

    act(() => {
      result.current.confirmYes();
    });
    expect(result.current.state).toMatchObject({
      kind: 'result',
      pendingLog: { outcome: 'confirmed', method: 'caregiver', itemId: 'stick' },
    });

    act(() => {
      result.current.confirmNo();
    });
    expect(result.current.state.kind).toBe('result');
  });
});
