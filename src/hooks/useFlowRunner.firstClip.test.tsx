import { StrictMode } from 'react';
import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AudioPlayer } from '../audio/output/player';
import { currentOption } from '../domain/flow/selectors';
import { mr } from '../domain/strings.mr';
import type { Item } from '../domain/types';
import { defaultSettings } from '../storage/settings';
import { useFlowRunner, type AudioPort, type SpeechPort } from './useFlowRunner';

/** Bundled Indic Tiny TTS male clip for काठी. The file is mr_lim_M, not an OS voice. */
const MR_LIM_STICK = '/audio/mr/item_stick.mp3';
const MR_LIM_SPECS = '/audio/mr/item_specs.mp3';

const stick: Item = {
  id: 'seed.use.stick',
  categoryId: 'needs',
  labelMr: 'काठी',
  seedClipKey: 'seed.use.stick',
  defaultOrder: 0,
  archived: false,
  createdAt: 0,
  updatedAt: 0,
};

const specs: Item = {
  id: 'seed.use.specs',
  categoryId: 'needs',
  labelMr: 'चष्मा',
  seedClipKey: 'seed.use.specs',
  defaultOrder: 1,
  archived: false,
  createdAt: 0,
  updatedAt: 0,
};

const manifest = {
  urlFor(key: string) {
    if (key === 'seed.use.stick') return MR_LIM_STICK;
    if (key === 'seed.use.specs') return MR_LIM_SPECS;
    return null;
  },
};

const partnerSnapshot = {
  items: [specs, stick],
  settings: { ...defaultSettings, responseMode: 'partner' as const },
};

function speechPort(spoken: { n: number }): SpeechPort {
  return {
    speak: () => {
      spoken.n += 1;
      return Promise.resolve();
    },
    cancel() {},
    marathiAvailable: () => Promise.resolve(true),
  };
}

describe('first clip when a category opens', () => {
  const previousContext = window.AudioContext;

  afterEach(() => {
    window.AudioContext = previousContext;
    vi.unstubAllGlobals();
  });

  it('plays index 0 and does not cancel that mr_lim_M clip before it starts', async () => {
    const spoken = { n: 0 };
    const synth = { speak: 0 };
    window.speechSynthesis = {
      speak: () => {
        synth.speak += 1;
      },
      cancel() {},
      getVoices: () => [],
    } as unknown as SpeechSynthesis;
    let started = false;
    const events: string[] = [];
    const audio: AudioPort = {
      unlock: vi.fn(),
      play: vi.fn((source: { url: string } | { blob: Blob }): Promise<void> => {
        started = true;
        events.push('url' in source ? source.url : 'blob');
        return new Promise<void>(() => undefined);
      }),
      stop: vi.fn(() => {
        events.push(started ? 'stop-after' : 'stop-before');
      }),
      on: () => () => undefined,
    };
    const { result } = renderHook(
      () =>
        useFlowRunner({
          snapshot: partnerSnapshot,
          audio,
          speech: speechPort(spoken),
          manifest,
          initialCategoryId: 'needs',
          search: '',
        }),
      { wrapper: StrictMode },
    );

    await waitFor(() => expect(audio.play).toHaveBeenCalled());
    expect(events.filter((event) => event.startsWith('/'))).toEqual([MR_LIM_STICK]);
    expect(events).not.toContain('stop-after');
    expect(events).not.toContain(MR_LIM_SPECS);
    expect(result.current.state).toMatchObject({
      kind: 'scan',
      level: 'item',
      index: 0,
      phase: 'speaking',
      audioFailed: false,
    });
    expect(result.current.ctx ? currentOption(result.current.state, result.current.ctx)?.labelMr : '').toBe('काठी');
    expect(spoken.n).toBe(0);
    expect(synth.speak).toBe(0);
  });

  it('holds item 0 with a Marathi cue when the browser blocks the first mr_lim_M clip, and replay tries it again', async () => {
    const spoken = { n: 0 };
    window.speechSynthesis = {
      speak: () => {
        spoken.n += 1;
      },
      cancel() {},
      getVoices: () => [],
    } as unknown as SpeechSynthesis;
    class FakeSource {
      buffer: AudioBuffer | null = null;
      onended: (() => void) | null = null;
      connect() {}
      disconnect() {}
      start() {
        this.onended?.();
      }
      stop() {}
    }
    class FakeContext {
      state: AudioContextState = 'suspended';
      sampleRate = 22050;
      destination = {};
      currentTime = 0;
      resume = vi.fn(async () => undefined);
      createBuffer = vi.fn(() => ({ duration: 0 }));
      createBufferSource = vi.fn(() => new FakeSource());
      decodeAudioData = vi.fn(async () => ({ duration: 1, length: 8, sampleRate: 22050, numberOfChannels: 1 }));
    }
    window.AudioContext = FakeContext as unknown as typeof AudioContext;
    vi.stubGlobal('fetch', () => Promise.resolve(new Response(new Uint8Array([1, 2, 3, 4]))));
    vi.stubGlobal(
      'Audio',
      class {
        src = '';
        preload = '';
        setAttribute() {}
        play() {
          return Promise.resolve();
        }
      },
    );
    const player = new AudioPlayer();
    const play = vi.spyOn(player, 'play');
    const { result } = renderHook(
      () =>
        useFlowRunner({
          snapshot: partnerSnapshot,
          audio: player,
          speech: speechPort(spoken),
          manifest,
          initialCategoryId: 'needs',
          search: '',
        }),
      { wrapper: StrictMode },
    );

    await waitFor(() => expect(result.current.state).toMatchObject({ kind: 'scan', index: 0, audioFailed: true }));
    expect(result.current.state).toMatchObject({ phase: 'speaking', level: 'item' });
    expect(result.current.caption).toBe(mr['err.audio']);
    expect(play).toHaveBeenCalledWith({ url: MR_LIM_STICK });
    expect(play.mock.calls.some((call) => call[0] && 'url' in call[0] && call[0].url === MR_LIM_SPECS)).toBe(false);
    expect(spoken.n).toBe(0);

    play.mockClear();
    act(() => result.current.partnerReplay('seed.use.stick'));
    await waitFor(() => expect(play).toHaveBeenCalledWith({ url: MR_LIM_STICK }));
    await waitFor(() => expect(result.current.state).toMatchObject({ index: 0, phase: 'speaking', audioFailed: true }));
    expect(result.current.caption).toBe(mr['err.audio']);
    expect(spoken.n).toBe(0);
  });
});
