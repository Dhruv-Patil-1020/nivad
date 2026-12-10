import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AudioPlaybackError } from '../audio/output/player';
import type { ClipManifest } from '../audio/output/voiceChain';
import { controlsFor, currentOption } from '../domain/flow/selectors';
import { listenWindowId, type VocalTag } from '../domain/flow/vocalGate';
import { mr } from '../domain/strings.mr';
import type { Item } from '../domain/types';
import { addSelection, listSelections } from '../storage/history';
import { defaultSettings } from '../storage/settings';
import { db } from '../storage/db';
import { listTraces } from '../storage/traces';
import { useFlowRunner, type AudioPort, type Clock } from './useFlowRunner';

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

const voiced = { urlFor: () => '/audio/mr/prompt_what.mp3' } satisfies ClipManifest;

function resolvingAudio(): AudioPort {
  return {
    unlock: vi.fn(),
    play: vi.fn(() => Promise.resolve()),
    stop: vi.fn(),
    on: () => () => undefined,
  };
}

beforeEach(async () => {
  window.sessionStorage.clear();
  await db.delete();
  await db.open();
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

function harness(options: {
  audio?: AudioPort;
  manifest?: ClipManifest;
  search?: string;
  mono?: { value: number };
  candidate?: { current: boolean };
  epoch?: { current: number };
  speechCounts?: { speak: number; getVoices: number };
}) {
  const mono = options.mono ?? { value: 1_000 };
  const candidateRef = options.candidate ?? { current: false };
  const micEpochRef = options.epoch ?? { current: 1 };
  let wall = 1_700_000_000_000;
  const clock: Clock = {
    setTimeout: (callback, ms) => window.setTimeout(callback, ms) as unknown as number,
    clearTimeout: (id) => window.clearTimeout(id),
    now: () => ++wall,
    monotonicNow: () => mono.value,
  };
  if (options.speechCounts) {
    const counts = options.speechCounts;
    window.speechSynthesis = {
      speak: () => {
        counts.speak += 1;
      },
      getVoices: () => {
        counts.getVoices += 1;
        return [];
      },
      cancel: () => undefined,
    } as unknown as SpeechSynthesis;
  }
  const snapshot = {
    items: [stick],
    settings: { ...defaultSettings, responseMode: 'voice' as const, listenMs: 2500 },
  };
  return renderHook(() =>
    useFlowRunner({
      snapshot,
      audio: options.audio ?? resolvingAudio(),
      clock,
      manifest: options.manifest ?? voiced,
      search: options.search ?? '',
      candidateRef,
      micEpochRef,
    }),
  );
}

async function flush() {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
}

async function until(
  result: ReturnType<typeof harness>['result'],
  ready: (state: ReturnType<typeof harness>['result']['current']['state']) => boolean,
) {
  for (let i = 0; i < 30; i += 1) {
    if (ready(result.current.state)) return;
    await flush();
  }
  throw new Error(`stuck in ${result.current.state.kind}`);
}

function admit(result: { current: { admitVocal: (vocal: VocalTag) => string } }, vocal: VocalTag) {
  let reason = '';
  act(() => {
    reason = result.current.admitVocal(vocal);
  });
  return reason;
}

function tagFor(
  result: ReturnType<typeof harness>['result'],
  eventId = 'burst-1',
): VocalTag {
  const state = result.current.state;
  if (state.kind !== 'scan') throw new Error('expected scan');
  const option = result.current.ctx ? currentOption(state, result.current.ctx) : null;
  return {
    sessionId: result.current.getSessionId(),
    micEpoch: 1,
    cycle: state.cycle,
    windowId: listenWindowId(state),
    optionId: option?.id ?? '',
    eventId,
    captureStart: 0,
    captureEnd: 20,
  };
}

async function listening(mono: { value: number }, candidate = { current: false }, epoch = { current: 1 }) {
  const result = harness({ mono, candidate, epoch }).result;
  await until(result, (state) => state.kind === 'scan' && state.phase === 'listening');
  const offered = result.current.state.kind === 'scan' && result.current.ctx
    ? currentOption(result.current.state, result.current.ctx)
    : null;
  if (offered && offered.kind !== 'item' && offered.kind !== 'call-bell') {
    act(() => {
      result.current.select('needs');
    });
    await until(result, (state) => state.kind === 'scan' && state.level === 'item' && state.phase === 'listening');
  }
  mono.value = 10_000;
  return result;
}

async function hold(result: ReturnType<typeof harness>['result'], mono: { value: number }, candidate: { current: boolean }) {
  candidate.current = true;
  const started = mono.value;
  await act(async () => {
    await vi.advanceTimersByTimeAsync(2500);
  });
  expect(result.current.state).toMatchObject({ kind: 'scan', pendingDecision: true, pendingStartedAt: started });
  return started;
}

describe('useFlowRunner pending deadline', () => {
  it('accepts a decision at 499 ms', async () => {
    const mono = { value: 1_000 };
    const candidate = { current: false };
    const result = await listening(mono, candidate);
    const started = await hold(result, mono, candidate);
    mono.value = started + 499;
    const reason = admit(result, tagFor(result));
    expect(reason).toBe('accepted');
    expect(result.current.state.kind).toBe('possible');
  });

  it('accepts a decision at exactly 500 ms', async () => {
    const mono = { value: 1_000 };
    const candidate = { current: false };
    const result = await listening(mono, candidate);
    const started = await hold(result, mono, candidate);
    mono.value = started + 500;
    expect(admit(result, tagFor(result))).toBe('accepted');
    expect(result.current.state.kind).toBe('possible');
  });

  it('rejects a decision at 501 ms while the expiry callback is still queued', async () => {
    const mono = { value: 1_000 };
    const candidate = { current: false };
    const result = await listening(mono, candidate);
    const started = await hold(result, mono, candidate);
    const queued = vi.getTimerCount();
    mono.value = started + 501;
    expect(admit(result, tagFor(result))).toBe('expired');
    expect(result.current.state).toMatchObject({ kind: 'scan', pendingDecision: true });
    expect(result.current.state.kind).not.toBe('possible');
    expect(vi.getTimerCount()).toBe(queued);
  });

  it('accepts a valid sound that crosses the listening-window boundary inside the cap', async () => {
    const mono = { value: 1_000 };
    const candidate = { current: false };
    const result = await listening(mono, candidate);
    const windowId = result.current.state.kind === 'scan' ? listenWindowId(result.current.state) : '';
    const started = await hold(result, mono, candidate);
    mono.value = started + 200;
    const vocal = tagFor(result);
    vocal.windowId = windowId;
    expect(admit(result, vocal)).toBe('accepted');
    expect(result.current.state.kind).toBe('possible');
  });

  it('drops a delayed result after expiry and does not select the next option', async () => {
    const mono = { value: 1_000 };
    const candidate = { current: false };
    const result = await listening(mono, candidate);
    const vocal = tagFor(result);
    const started = await hold(result, mono, candidate);
    mono.value = started + 501;
    await act(async () => {
      await vi.advanceTimersByTimeAsync(500);
    });
    expect(result.current.state.kind).toBe('scan');
    if (result.current.state.kind !== 'scan') return;
    expect(result.current.state.pendingDecision).not.toBe(true);
    expect(result.current.state.index).not.toBe(0);
    expect(admit(result, vocal)).not.toBe('accepted');
    expect(result.current.state.kind).not.toBe('possible');
  });

  it('consumes one event id', async () => {
    const mono = { value: 1_000 };
    const result = await listening(mono);
    mono.value += 400;
    const vocal = tagFor(result, 'same');
    expect(admit(result, vocal)).toBe('accepted');
    expect(admit(result, vocal)).toBe('duplicate');
    expect(result.current.state.kind).toBe('possible');
  });

  it('rejects recognition after STOP', async () => {
    const mono = { value: 1_000 };
    const result = await listening(mono);
    const vocal = tagFor(result);
    act(() => result.current.stop());
    expect(admit(result, vocal)).toBe('stopped');
    expect(result.current.state.kind).toBe('stopped');
  });

  it('rejects recognition after the microphone epoch changes', async () => {
    const mono = { value: 1_000 };
    const epoch = { current: 1 };
    const result = await listening(mono, { current: false }, epoch);
    const vocal = tagFor(result);
    const before = result.current.state;
    epoch.current = 2;
    expect(admit(result, vocal)).toBe('mic-transfer');
    expect(result.current.state).toBe(before);
  });

  it('rejects recognition during playback and through the 400 ms tail', async () => {
    const mono = { value: 1_000 };
    const result = harness({ mono }).result;
    await until(result, (state) => state.kind === 'scan' && state.phase === 'listening');
    expect(admit(result, tagFor(result, 'tail'))).toBe('playback');
    mono.value = 1_400;
    expect(admit(result, tagFor(result, 'after-tail'))).toBe('accepted');
  });

  it('rejects recognition during confirm', async () => {
    const mono = { value: 1_000 };
    const result = await listening(mono);
    mono.value += 400;
    act(() => result.current.select('needs'));
    await until(result, (state) => state.kind === 'scan' && state.level === 'item' && state.phase === 'listening');
    mono.value += 400;
    act(() => result.current.select('stick'));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(700);
    });
    await until(result, (state) => state.kind === 'confirm');
    const state = result.current.state;
    if (state.kind !== 'confirm') throw new Error('expected confirm');
    const vocal: VocalTag = {
      sessionId: result.current.getSessionId(),
      micEpoch: 1,
      cycle: state.cycle,
      windowId: 'confirm',
      optionId: state.option.id,
      eventId: 'confirm-sound',
      captureStart: 0,
      captureEnd: 10,
    };
    expect(admit(result, vocal)).toBe('confirm');
    expect(result.current.state.kind).toBe('confirm');
  });

  it('resets boundary and expiry counters on the next run', async () => {
    const mono = { value: 1_000 };
    const candidate = { current: false };
    const result = await listening(mono, candidate);
    const first = tagFor(result);
    candidate.current = false;
    mono.value = 20_000;
    await act(async () => {
      await vi.advanceTimersByTimeAsync(2500);
    });
    expect(admit(result, first)).not.toBe('accepted');
    candidate.current = true;
    await until(result, (state) => state.kind === 'scan' && state.phase === 'listening');
    mono.value = 30_000;
    const started = await hold(result, mono, candidate);
    mono.value = started + 501;
    await act(async () => {
      await vi.advanceTimersByTimeAsync(500);
    });
    act(() => result.current.restart());
    await flush();
    act(() => result.current.stop());
    await act(async () => {
      await vi.advanceTimersByTimeAsync(20);
    });
    vi.useRealTimers();
    const traces = await listTraces();
    expect(traces).toHaveLength(2);
    expect(traces[0]).toMatchObject({ boundaryMisses: 1, expiredPendingDecisions: 1 });
    expect(traces[1]).toMatchObject({ boundaryMisses: 0, expiredPendingDecisions: 0 });
  });
});

describe('useFlowRunner audio failure recovery', () => {
  function counts() {
    return { speak: 0, getVoices: 0 };
  }

  it('holds a missing manifest without advancing or speaking', async () => {
    const speech = counts();
    const audio = resolvingAudio();
    const result = harness({ audio, manifest: { urlFor: () => null }, speechCounts: speech }).result;
    await flush();
    await flush();
    expect(result.current.state).toMatchObject({ kind: 'prompt', audioFailed: true });
    expect(result.current.caption).toBe(mr['err.audio']);
    expect(audio.play).not.toHaveBeenCalled();
    expect(speech).toEqual({ speak: 0, getVoices: 0 });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(5_000);
    });
    expect(result.current.state).toMatchObject({ kind: 'prompt', audioFailed: true });
  });

  it('holds a missing clip', async () => {
    const speech = counts();
    const result = harness({ manifest: { urlFor: () => null }, speechCounts: speech }).result;
    await flush();
    expect(result.current.state).toMatchObject({ kind: 'prompt', audioFailed: true });
    expect(speech.speak).toBe(0);
    expect(speech.getVoices).toBe(0);
  });

  it('holds an HTTP asset failure', async () => {
    const speech = counts();
    const audio = resolvingAudio();
    vi.mocked(audio.play).mockRejectedValue(new AudioPlaybackError('fetch'));
    const result = harness({ audio, speechCounts: speech }).result;
    await flush();
    await flush();
    expect(result.current.state).toMatchObject({ kind: 'prompt', audioFailed: true });
    expect(speech).toEqual({ speak: 0, getVoices: 0 });
  });

  it('holds a corrupt mp3', async () => {
    const audio = resolvingAudio();
    vi.mocked(audio.play).mockRejectedValue(new AudioPlaybackError('corrupt'));
    const result = harness({ audio }).result;
    await flush();
    await flush();
    expect(result.current.state).toMatchObject({ kind: 'prompt', audioFailed: true });
  });

  it('holds a decode failure', async () => {
    const audio = resolvingAudio();
    vi.mocked(audio.play).mockRejectedValue(new AudioPlaybackError('decode'));
    const result = harness({ audio }).result;
    await flush();
    await flush();
    expect(result.current.state).toMatchObject({ kind: 'prompt', audioFailed: true });
  });

  it('recovers when retry plays the prompt', async () => {
    const audio = resolvingAudio();
    vi.mocked(audio.play).mockRejectedValueOnce(new AudioPlaybackError('fetch'));
    const result = harness({ audio }).result;
    await flush();
    await flush();
    expect(result.current.state).toMatchObject({ kind: 'prompt', audioFailed: true });
    act(() => result.current.retryClip());
    await until(result, (state) => state.kind === 'scan');
    expect(result.current.state.kind).not.toBe('prompt');
  });

  it('stays failed when retry fails again', async () => {
    const audio = resolvingAudio();
    vi.mocked(audio.play).mockRejectedValue(new AudioPlaybackError('fetch'));
    const result = harness({ audio }).result;
    await flush();
    await flush();
    act(() => result.current.retryClip());
    await flush();
    await flush();
    act(() => result.current.retryClip());
    await flush();
    await flush();
    expect(result.current.state).toMatchObject({ kind: 'prompt', audioFailed: true });
  });

  it('lets assisted touch select after the prompt fails', async () => {
    const audio = resolvingAudio();
    vi.mocked(audio.play).mockRejectedValue(new AudioPlaybackError('missing-clip'));
    const result = harness({ audio }).result;
    await flush();
    await flush();
    act(() => result.current.switchToTouch());
    await flush();
    expect(result.current.state.kind).toBe('scan');
    expect(result.current.ctx?.responseMode).toBe('touch');
    act(() => result.current.select('needs'));
    expect(result.current.state).toMatchObject({ kind: 'scan', level: 'item' });
  });

  it('STOP during a failed playback leaves the run stopped', async () => {
    let resolvePlay: (() => void) | undefined;
    const audio: AudioPort = {
      unlock: vi.fn(),
      play: vi.fn(() => new Promise<void>((resolve) => {
        resolvePlay = resolve;
      })),
      stop: vi.fn(),
      on: () => () => undefined,
    };
    const result = harness({ audio }).result;
    await flush();
    act(() => result.current.stop());
    resolvePlay?.();
    await flush();
    expect(result.current.state.kind).toBe('stopped');
  });

  it('does not let the 300 ms test cap turn a failure into playback, and recovers offline', async () => {
    const speech = counts();
    let offline = true;
    const audio = resolvingAudio();
    vi.mocked(audio.play).mockImplementation(() =>
      offline ? Promise.reject(new TypeError('Failed to fetch')) : Promise.resolve(),
    );
    const result = harness({
      audio,
      search: '?testTiming=1&mode=voice',
      speechCounts: speech,
      manifest: { urlFor: () => (offline ? null : '/audio/mr/prompt_what.mp3') },
    }).result;
    await flush();
    await flush();
    expect(result.current.state).toMatchObject({ kind: 'prompt', audioFailed: true });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(300);
    });
    expect(result.current.state).toMatchObject({ kind: 'prompt', audioFailed: true });
    expect(speech).toEqual({ speak: 0, getVoices: 0 });
    offline = false;
    act(() => result.current.retryClip());
    await until(result, (state) => state.kind === 'scan');
  });

  it('does not advance a still-pending 800 ms failure at the 300 ms test cap', async () => {
    let rejectPlay: (error: Error) => void = () => undefined;
    const audio: AudioPort = {
      unlock: vi.fn(),
      stop: vi.fn(),
      on: () => () => undefined,
      play: vi.fn(
        () =>
          new Promise<void>((_resolve, reject) => {
            rejectPlay = reject;
          }),
      ),
    };
    const result = harness({ audio, search: '?testTiming=1&mode=touch' }).result;
    await flush();
    await flush();
    expect(audio.play).toHaveBeenCalled();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(300);
    });
    expect(result.current.state).toMatchObject({ kind: 'prompt' });
    await act(async () => {
      rejectPlay(new AudioPlaybackError('fetch 503'));
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(result.current.state).toMatchObject({ kind: 'prompt', audioFailed: true });
    expect(result.current.caption).toBe(mr['err.audio']);
  });

  it('does not advance a still-pending 800 ms success at the 300 ms test cap', async () => {
    const playing: Array<() => void> = [];
    let resolvePlay: (() => void) | undefined;
    const audio: AudioPort = {
      unlock: vi.fn(),
      stop: vi.fn(() => {
        resolvePlay?.();
      }),
      on: (event, listener) => {
        if (event === 'playing') playing.push(listener);
        return () => undefined;
      },
      play: vi.fn(
        () =>
          new Promise<void>((resolve) => {
            resolvePlay = () => {
              for (const listener of playing) listener();
              resolve();
            };
          }),
      ),
    };
    const result = harness({ audio, search: '?testTiming=1&mode=touch' }).result;
    await flush();
    await flush();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(300);
    });
    expect(result.current.state).toMatchObject({ kind: 'prompt' });
    await act(async () => {
      resolvePlay?.();
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(result.current.state.kind).not.toBe('prompt');
  });

  it('retries the same read-back candidate and assisted touch does not confirm it', async () => {
    let failReadback = true;
    const audio = resolvingAudio();
    vi.mocked(audio.play).mockImplementation(async (source) => {
      if (failReadback && 'url' in source && source.url.includes('rb_correct')) {
        throw new AudioPlaybackError('fetch 503');
      }
    });
    const manifest: ClipManifest = {
      urlFor: (key) => (key === 'confirm.right' ? '/audio/mr/rb_correct.mp3' : `/audio/mr/${key}.mp3`),
    };
    const result = harness({ audio, manifest, search: '?testTiming=1&mode=touch' }).result;
    await until(
      result,
      (state) => state.kind === 'scan' && state.phase === 'listening' && state.level === 'category',
    );
    act(() => result.current.select('needs'));
    await until(result, (state) => state.kind === 'scan' && state.level === 'item' && state.phase === 'listening');
    act(() => result.current.select('stick'));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(600);
    });
    await until(result, (state) => state.kind === 'readback' && 'audioFailed' in state && state.audioFailed);
    expect(result.current.state).toMatchObject({
      kind: 'readback',
      audioFailed: true,
      option: { id: 'stick' },
    });
    expect(result.current.caption).toBe(mr['err.audio']);
    expect(controlsFor(result.current.state)).toMatchObject({ retry: true, useTouch: true, stop: true, yes: false });
    failReadback = false;
    act(() => result.current.retryClip());
    await until(result, (state) => state.kind === 'confirm');
    expect(result.current.state).toMatchObject({ kind: 'confirm', option: { id: 'stick' } });
    vi.useRealTimers();
    expect((await listSelections()).filter((row) => row.outcome === 'confirmed')).toHaveLength(0);
    vi.useFakeTimers();
    const again = harness({
      audio: (() => {
        const port = resolvingAudio();
        vi.mocked(port.play).mockImplementation(async (source) => {
          if ('url' in source && source.url.includes('rb_correct')) throw new AudioPlaybackError('fetch 503');
        });
        return port;
      })(),
      manifest,
      search: '?testTiming=1&mode=touch',
    }).result;
    await until(
      again,
      (state) => state.kind === 'scan' && state.phase === 'listening' && state.level === 'category',
    );
    act(() => again.current.select('needs'));
    await until(again, (state) => state.kind === 'scan' && state.level === 'item' && state.phase === 'listening');
    act(() => again.current.select('stick'));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(600);
    });
    await until(again, (state) => state.kind === 'readback' && 'audioFailed' in state && state.audioFailed);
    act(() => again.current.switchToTouch());
    await flush();
    expect(again.current.state).toMatchObject({ kind: 'confirm', option: { id: 'stick' } });
    expect(again.current.ctx?.responseMode).toBe('touch');
    vi.useRealTimers();
    expect((await listSelections()).filter((row) => row.outcome === 'confirmed')).toHaveLength(0);
  });

  it('keeps an existing Dexie choice when the prompt fails', async () => {
    vi.useRealTimers();
    await addSelection({
      itemId: 'stick',
      categoryId: 'needs',
      at: 10,
      bucket: 'morning',
      outcome: 'confirmed',
      method: 'touch',
    });
    vi.useFakeTimers();
    const audio = resolvingAudio();
    vi.mocked(audio.play).mockRejectedValue(new AudioPlaybackError('decode'));
    const result = harness({ audio }).result;
    await flush();
    await flush();
    act(() => result.current.stop());
    vi.useRealTimers();
    const rows = await listSelections();
    expect(rows.map((row) => row.itemId)).toEqual(['stick']);
    expect(result.current.state.kind).toBe('stopped');
  });
});
