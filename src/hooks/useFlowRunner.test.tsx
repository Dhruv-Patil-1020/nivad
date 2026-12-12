import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AudioPlaybackError } from '../audio/output/player';
import type { ClipManifest } from '../audio/output/voiceChain';
import { mr } from '../domain/strings.mr';
import { estimateMs } from '../domain/flow/timing';
import { defaultSettings, getSettings, updateSettings } from '../storage/settings';
import { db } from '../storage/db';
import type { Item, Settings } from '../domain/types';
import { shouldForwardLongHa, useFlowRunner, type AudioPort, type Clock, type MicPort, type SpeechPort } from './useFlowRunner';
import type { FlowContext } from '../domain/flow/events';
import { buildFlowContext, callBellOption } from '../domain/flow/options';
import { initialState, reduce } from '../domain/flow/machine';

function offerBell(ctx: FlowContext): FlowContext {
  return { ...ctx, rootOptions: [callBellOption(), ...ctx.rootOptions.filter((option) => option.kind !== 'call-bell')] };
}

const manifest: ClipManifest = { urlFor: () => null };

function clock(): Clock {
  return {
    setTimeout: (callback, ms) => window.setTimeout(callback, ms) as unknown as number,
    clearTimeout: (id) => window.clearTimeout(id),
    now: () => 1_700_000_000_000,
    monotonicNow: () => performance.now(),
  };
}

const quietSpeech: SpeechPort = {
  speak: () => Promise.resolve(),
  cancel() {},
  marathiAvailable: () => Promise.resolve(false),
};

function hangingAudio(): AudioPort {
  const listeners = new Set<() => void>();
  let finish: (() => void) | null = null;
  return {
    unlock: vi.fn(),
    play: vi.fn(() => {
      for (const listener of listeners) listener();
      return new Promise<void>((resolve) => {
        finish = resolve;
      });
    }),
    stop: vi.fn(() => {
      const done = finish;
      finish = null;
      done?.();
    }),
    on: (event, listener) => {
      if (event === 'playing') listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

describe('long हा forwarding', () => {
  it('forwards only while तातडीचं is the offered option', () => {
    const ctx = offerBell(buildFlowContext({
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
    }));
    const urgent = reduce(reduce(initialState, { type: 'START' }, ctx), { type: 'CLIP_ENDED' }, ctx);
    expect(shouldForwardLongHa(urgent, ctx, true)).toBe(true);
    expect(shouldForwardLongHa(urgent, ctx, false)).toBe(false);
    const needs = reduce(urgent, { type: 'TOUCH_SELECT', optionId: 'needs' }, ctx);
    expect(shouldForwardLongHa(needs, ctx, true)).toBe(false);
  });

  it('blocks a voice hold loaded from a legacy long-press-off row until the caregiver opts in', async () => {
    await db.delete();
    await db.open();
    const legacy: Partial<Settings> = { ...defaultSettings, callBellLongPressOnly: false };
    delete legacy.callBellVoiceHoldEnabled;
    await db.settings.put(legacy as Settings);
    const ctx = offerBell(buildFlowContext({
      items: [],
      responseMode: 'voice-caregiver-confirm',
      cycles: 1,
      itemsPerPage: 4,
      listenMs: 2500,
    }));
    const speaking = reduce(reduce(initialState, { type: 'START' }, ctx), { type: 'CLIP_ENDED' }, ctx);
    const urgent = reduce(speaking, { type: 'CLIP_ENDED' }, ctx);
    const blocked = await getSettings();
    expect(blocked.callBellVoiceHoldEnabled).toBe(false);
    expect(shouldForwardLongHa(urgent, ctx, blocked.callBellVoiceHoldEnabled === true)).toBe(false);
    const voiced = reduce(urgent, { type: 'SOUND' }, ctx);
    expect(voiced).toMatchObject({
      kind: 'possible',
      source: 'voice',
      option: { kind: 'call-bell' },
    });
    const confirm = reduce(reduce(voiced, { type: 'CLIP_ENDED' }, ctx), { type: 'CLIP_ENDED' }, ctx);
    expect(confirm.kind).toBe('confirm');
    expect(reduce(confirm, { type: 'CONFIRM_YES', source: 'caregiver' }, ctx)).toMatchObject({
      kind: 'callBell',
      method: 'caregiver',
    });
    expect(reduce(urgent, { type: 'CALL_BELL', method: 'touch' }, ctx)).toMatchObject({
      kind: 'callBell',
      method: 'touch',
    });
    const opted = await updateSettings({ callBellVoiceHoldEnabled: true });
    expect(opted.callBellVoiceHoldEnabled).toBe(true);
    expect(shouldForwardLongHa(urgent, ctx, opted.callBellVoiceHoldEnabled === true)).toBe(true);
    expect(reduce(urgent, { type: 'CALL_BELL', method: 'voice' }, ctx)).toMatchObject({
      kind: 'callBell',
      method: 'voice',
    });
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
    expect(result.current.caption).toBe(mr['err.audio']);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(estimateMs(mr['prompt.what']));
    });
    expect(result.current.state.kind).toBe('prompt');
    act(() => {
      result.current.retryClip();
    });
    expect(result.current.state).toMatchObject({ kind: 'prompt', audioFailed: false });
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
      seedClipKey: 'seed.use.stick',
      defaultOrder: 0,
      archived: false,
      createdAt: 0,
      updatedAt: 0,
    };
    const snapshot = { items: [stick], settings: { ...defaultSettings, responseMode: 'voice' as const } };
    const timers = clock();
    const audio = hangingAudio();
    const { result } = renderHook(() =>
      useFlowRunner({
        snapshot,
        audio,
        speech: quietSpeech,
        clock: timers,
        manifest: { urlFor: () => '/audio/mr/prompt_what.mp3' },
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
      await vi.advanceTimersByTimeAsync(700);
    });
    expect(result.current.state.kind).toBe('confirm');
    expect(calls.at(-1)).toBe('disarm');
    expect(result.current.ctx?.responseMode).toBe('voice-caregiver-confirm');

    act(() => {
      result.current.dispatch({ type: 'SOUND' });
    });
    expect(result.current.state).toMatchObject({
      kind: 'confirm',
      heardHa: true,
      ignoredConfirmSounds: 1,
    });
    expect(calls.at(-1)).toBe('disarm');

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

  it('commits one confirmed row for a double हो and a second row only on the next run', async () => {
    await db.delete();
    await db.open();
    const stick: Item = {
      id: 'stick',
      categoryId: 'needs',
      labelMr: 'काठी',
      defaultOrder: 0,
      archived: false,
      createdAt: 0,
      updatedAt: 0,
    };
    const snapshot = { items: [stick], settings: { ...defaultSettings, responseMode: 'touch' as const } };
    const audio = hangingAudio();
    const timers = clock();
    const { result } = renderHook(() =>
      useFlowRunner({
        snapshot,
        audio,
        speech: quietSpeech,
        clock: timers,
        manifest,
        search: '',
      }),
    );
    expect(result.current.state.kind).toBe('prompt');

    function reachConfirm() {
      act(() => {
        result.current.dispatch({ type: 'CLIP_ENDED' });
        result.current.select('needs');
        result.current.select('stick');
        result.current.dispatch({ type: 'CLIP_ENDED' });
        result.current.dispatch({ type: 'CLIP_ENDED' });
        result.current.confirmYes();
        result.current.confirmYes();
        result.current.dispatch({ type: 'AUDIO_ERROR', reason: 'decode' });
      });
    }

    reachConfirm();
    expect(result.current.state.kind).toBe('result');
    await waitFor(async () => {
      const rows = await db.selections.filter((row) => row.outcome === 'confirmed').toArray();
      expect(rows).toHaveLength(1);
      expect(rows[0]?.id.endsWith(':confirmed:stick:needs')).toBe(true);
    });

    act(() => {
      result.current.restart();
    });
    expect(result.current.state.kind).toBe('prompt');
    reachConfirm();
    await waitFor(async () => {
      const rows = await db.selections.filter((row) => row.outcome === 'confirmed').toArray();
      const ids = rows.map((row) => row.id);
      expect(ids).toHaveLength(2);
      expect(new Set(ids).size).toBe(2);
      expect(ids.every((id) => id.endsWith(':confirmed:stick:needs'))).toBe(true);
    });
    await waitFor(async () => {
      const traces = await db.traces.filter((row) => row.outcome === 'confirmed').toArray();
      expect(traces).toHaveLength(2);
    });
    db.close();
    await db.open();
    expect(await db.traces.filter((row) => row.outcome === 'confirmed').count()).toBe(2);
  });

  it('stores a second confirmed row and trace when the same item is confirmed after the runner is created again', async () => {
    await db.delete();
    await db.open();
    const stick: Item = {
      id: 'stick',
      categoryId: 'needs',
      labelMr: 'काठी',
      defaultOrder: 0,
      archived: false,
      createdAt: 0,
      updatedAt: 0,
    };
    const snapshot = { items: [stick], settings: { ...defaultSettings, responseMode: 'touch' as const } };

    function mount() {
      return renderHook(() =>
        useFlowRunner({
          snapshot,
          audio: hangingAudio(),
          speech: quietSpeech,
          clock: clock(),
          manifest,
          search: '',
        }),
      );
    }

    function confirmStick(result: ReturnType<typeof mount>['result']) {
      act(() => {
        result.current.dispatch({ type: 'CLIP_ENDED' });
        result.current.select('needs');
        result.current.select('stick');
        result.current.dispatch({ type: 'CLIP_ENDED' });
        result.current.dispatch({ type: 'CLIP_ENDED' });
        result.current.confirmYes();
        result.current.confirmYes();
      });
    }

    const first = mount();
    expect(first.result.current.state.kind).toBe('prompt');
    confirmStick(first.result);
    await waitFor(async () => {
      expect(await db.selections.filter((row) => row.outcome === 'confirmed').count()).toBe(1);
      expect(await db.traces.filter((row) => row.outcome === 'confirmed').count()).toBe(1);
    });
    first.unmount();

    const second = mount();
    expect(second.result.current.state.kind).toBe('prompt');
    confirmStick(second.result);
    await waitFor(async () => {
      expect(await db.selections.filter((row) => row.outcome === 'confirmed').count()).toBe(2);
      expect(await db.traces.filter((row) => row.outcome === 'confirmed').count()).toBe(2);
    });
    const rows = await db.selections.filter((row) => row.outcome === 'confirmed').toArray();
    expect(new Set(rows.map((row) => row.id)).size).toBe(2);
    expect(rows.every((row) => row.itemId === 'stick' && row.id.endsWith(':confirmed:stick:needs'))).toBe(true);
    second.unmount();
  });

  it('calls mic.stopNow() synchronously inside runner.stop()', () => {
    const audio = hangingAudio();
    const mic: MicPort = {
      arm: vi.fn(),
      disarm: vi.fn(),
      stopNow: vi.fn(),
    };
    const snapshot = {
      items: [],
      settings: { ...defaultSettings, responseMode: 'voice' as const },
    };
    const { result } = renderHook(() =>
      useFlowRunner({
        snapshot,
        audio,
        speech: quietSpeech,
        clock: clock(),
        manifest,
        mic,
        search: '?testTiming=1&mode=voice',
      }),
    );

    vi.mocked(mic.disarm).mockClear();
    expect(mic.stopNow).not.toHaveBeenCalled();
    act(() => result.current.stop());
    expect(mic.disarm).toHaveBeenCalledTimes(1);
    expect(mic.stopNow).toHaveBeenCalledTimes(1);
  });

  it('prevents an unmounting runner microtask from stopping a newly started run on the shared player', async () => {
    let ownerSeq = 0;
    let activeOwner = 0;
    const stop = vi.fn();
    const sharedMock: AudioPort = {
      unlock: vi.fn(),
      play: vi.fn(() => new Promise<void>(() => undefined)),
      stop,
      on: () => () => undefined,
      claimOwner: () => {
        ownerSeq += 1;
        activeOwner = ownerSeq;
        return activeOwner;
      },
      stopIfOwner: (ownerId: number) => {
        if (activeOwner === ownerId) stop();
      },
    };
    const snapshot = {
      items: [],
      settings: { ...defaultSettings, responseMode: 'partner' as const },
    };
    const first = renderHook(() =>
      useFlowRunner({
        snapshot,
        audio: sharedMock,
        speech: quietSpeech,
        clock: clock(),
        manifest: { urlFor: () => '/audio/mr/prompt_what.mp3' },
        search: '',
      }),
    );

    await waitFor(() => expect(sharedMock.play).toHaveBeenCalledTimes(1));
    stop.mockClear();

    // Unmount first instance (queues stopIfOwner microtask), then immediately mount second instance before microtask flushes.
    first.unmount();
    const second = renderHook(() =>
      useFlowRunner({
        snapshot,
        audio: sharedMock,
        speech: quietSpeech,
        clock: clock(),
        manifest: { urlFor: () => '/audio/mr/prompt_what.mp3' },
        search: '',
      }),
    );

    await Promise.resolve();
    await waitFor(() => expect(sharedMock.play).toHaveBeenCalledTimes(2));
    // Only the second run's initial applyRef() cleared prior playback; the stale unmount microtask did NOT stop run 2.
    expect(stop).toHaveBeenCalledTimes(1);
    second.unmount();
  });

  it('waits a bounded 350ms route-settle window in voice mode (!testTiming) and cancels prompt_what cleanly on Stop', async () => {
    vi.useFakeTimers();
    let mono = 1_000;
    const fakeClock: Clock = {
      setTimeout: (callback, ms) => window.setTimeout(callback, ms) as unknown as number,
      clearTimeout: (id) => window.clearTimeout(id),
      now: () => 1_700_000_000_000,
      monotonicNow: () => mono,
    };
    const advance = async (ms: number) => {
      mono += ms;
      await vi.advanceTimersByTimeAsync(ms);
    };

    let resolveAttach: () => void = () => undefined;
    const mic: MicPort = {
      arm: vi.fn(),
      disarm: vi.fn(),
      stopNow: vi.fn(() => resolveAttach()),
      awaitAttach: () =>
        new Promise<void>((resolve) => {
          resolveAttach = resolve;
        }),
    };
    const audio = hangingAudio();
    const snapshot = {
      items: [],
      settings: { ...defaultSettings, responseMode: 'voice' as const },
    };
    const voiceManifest = { urlFor: () => '/audio/mr/prompt_what.mp3' };

    // 1. Stop during the settle window cancels cleanly without ever playing prompt_what.
    const cancelled = renderHook(() =>
      useFlowRunner({
        snapshot,
        audio,
        speech: quietSpeech,
        clock: fakeClock,
        manifest: voiceManifest,
        mic,
        search: '',
      }),
    );

    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(cancelled.result.current.state.kind).toBe('prompt');
    expect(audio.play).not.toHaveBeenCalled();

    // Mic finishes attaching at 50 ms; settle window of 350 ms starts.
    await act(async () => {
      await advance(50);
      resolveAttach();
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(audio.play).not.toHaveBeenCalled();

    // Press Stop mid-settle (after 100 ms of the 350 ms window).
    await act(async () => {
      await advance(100);
      cancelled.result.current.stop();
    });
    expect(cancelled.result.current.state.kind).toBe('stopped');

    await act(async () => {
      await advance(1_000);
    });
    expect(audio.play).not.toHaveBeenCalled();
    cancelled.unmount();

    // 2. Normal settle window plays prompt_what right after 350 ms, and never hangs past 500 ms cap when attach stalls.
    vi.mocked(audio.play).mockClear();
    const stalledMic: MicPort = {
      arm: vi.fn(),
      disarm: vi.fn(),
      stopNow: vi.fn(),
      awaitAttach: () => new Promise<void>(() => undefined),
    };
    const normal = renderHook(() =>
      useFlowRunner({
        snapshot,
        audio,
        speech: quietSpeech,
        clock: fakeClock,
        manifest: voiceManifest,
        mic: stalledMic,
        search: '',
      }),
    );
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(audio.play).not.toHaveBeenCalled();

    await act(async () => {
      await advance(499);
    });
    expect(audio.play).not.toHaveBeenCalled();

    await act(async () => {
      await advance(1);
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(audio.play).toHaveBeenCalledWith({ url: '/audio/mr/prompt_what.mp3' });
    normal.unmount();

    // 3. Fast attach resolves at 50 ms, waits 350 ms settle (400 ms total), then plays prompt_what.
    vi.mocked(audio.play).mockClear();
    let resolveFast: () => void = () => undefined;
    const fastMic: MicPort = {
      arm: vi.fn(),
      disarm: vi.fn(),
      stopNow: vi.fn(),
      awaitAttach: () =>
        new Promise<void>((resolve) => {
          resolveFast = resolve;
        }),
    };
    const fast = renderHook(() =>
      useFlowRunner({
        snapshot,
        audio,
        speech: quietSpeech,
        clock: fakeClock,
        manifest: voiceManifest,
        mic: fastMic,
        search: '',
      }),
    );
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
      await advance(50);
      resolveFast();
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(audio.play).not.toHaveBeenCalled();

    await act(async () => {
      await advance(349);
    });
    expect(audio.play).not.toHaveBeenCalled();

    await act(async () => {
      await advance(1);
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(audio.play).toHaveBeenCalledWith({ url: '/audio/mr/prompt_what.mp3' });
    fast.unmount();

    // 4. testTiming=1 and partner mode have 0 ms delay even with awaitAttach present.
    vi.mocked(audio.play).mockClear();
    const immediateVoice = renderHook(() =>
      useFlowRunner({
        snapshot,
        audio,
        speech: quietSpeech,
        clock: fakeClock,
        manifest: voiceManifest,
        mic: stalledMic,
        search: '?testTiming=1&mode=voice',
      }),
    );
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(audio.play).toHaveBeenCalledWith({ url: '/audio/mr/prompt_what.mp3' });
    immediateVoice.unmount();

    vi.mocked(audio.play).mockClear();
    const immediatePartner = renderHook(() =>
      useFlowRunner({
        snapshot: { items: [], settings: { ...defaultSettings, responseMode: 'partner' as const } },
        audio,
        speech: quietSpeech,
        clock: fakeClock,
        manifest: voiceManifest,
        mic: stalledMic,
        search: '',
      }),
    );
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(audio.play).toHaveBeenCalledWith({ url: '/audio/mr/prompt_what.mp3' });
    immediatePartner.unmount();
  });
});
