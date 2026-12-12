import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mr } from '../../domain/strings.mr';
import { db } from '../../storage/db';
import { ensureSeed } from '../../storage/items';
import { defaultSettings, getSettings } from '../../storage/settings';
import { listTraces } from '../../storage/traces';

const audioMock = vi.hoisted(() => ({
  listeners: new Map<'playing' | 'ended', Set<() => void>>(),
  stop: vi.fn(),
  play: vi.fn(async () => undefined),
}));

const pcmMock = vi.hoisted(() => ({
  stored: [] as number[],
  onPcm: ((_db: number, _samples: Float32Array) => undefined) as (db: number, samples: Float32Array) => void,
}));

const micMock = vi.hoisted(() => ({
  tracks: [] as Array<{ readyState: 'live' | 'ended'; muted: boolean; enabled: boolean; stop: () => void }>,
}));

vi.mock('../../audio/output/clipManifest', async () => {
  const actual = await vi.importActual<typeof import('../../audio/output/clipManifest')>(
    '../../audio/output/clipManifest',
  );
  return {
    ...actual,
    clipManifest: { urlFor: () => '/audio/mr/clip.mp3' },
  };
});

vi.mock('../../audio/output/player', async () => {
  const actual = await vi.importActual<typeof import('../../audio/output/player')>('../../audio/output/player');
  const player = {
    unlock() {},
    play: async () => {
      audioMock.listeners.get('playing')?.forEach((fn) => fn());
      await audioMock.play();
      audioMock.listeners.get('ended')?.forEach((fn) => fn());
    },
    stop: audioMock.stop,
    on: (event: 'playing' | 'ended', listener: () => void) => {
      const set = audioMock.listeners.get(event) ?? new Set();
      set.add(listener);
      audioMock.listeners.set(event, set);
      return () => set.delete(listener);
    },
    startChime() {},
    stopChime() {},
    playTone: async () => undefined,
  };
  return { ...actual, sharedPlayer: () => player };
});

vi.mock('../../audio/input/pcmCapture', async () => {
  const actual = await vi.importActual<typeof import('../../audio/input/pcmCapture')>('../../audio/input/pcmCapture');
  return {
    ...actual,
    PcmCapture: {
      start: vi.fn(async (_stream: MediaStream, cb: (db: number, samples: Float32Array) => void) => {
        pcmMock.onPcm = (db, samples) => {
          for (const sample of samples) pcmMock.stored.push(sample);
          cb(db, samples);
        };
        return {
          backend: 'worklet' as const,
          ring: () => Float32Array.from(pcmMock.stored),
          stop: vi.fn(async () => new Float32Array()),
        };
      }),
    },
  };
});

vi.mock('../../audio/input/yamnetClassifier', async () => {
  const actual = await vi.importActual<typeof import('../../audio/input/yamnetClassifier')>(
    '../../audio/input/yamnetClassifier',
  );
  return {
    ...actual,
    ensureYamnet: vi.fn(async () => 'ready' as const),
    classifySlice: vi.fn(() => ({
      status: 'ready' as const,
      top: [{ label: 'Speech', score: 0.9 }],
      topClass: 'Speech',
      rejected: false,
      fault: 'none' as const,
    })),
  };
});

import { PcmCapture } from '../../audio/input/pcmCapture';
import { Communicate } from './Communicate';

function pushDb(db: number, frames: number) {
  const amp = db <= -120 ? 0 : 10 ** (db / 20);
  for (let i = 0; i < frames; i += 1) {
    pcmMock.onPcm(db, new Float32Array(320).fill(amp));
  }
}

describe('Communicate hall-noise armor', () => {
  const originalDevices = navigator.mediaDevices;
  const originalSpeech = window.speechSynthesis;
  let speechSpeakSpy: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    pcmMock.stored.length = 0;
    micMock.tracks = [];
    audioMock.stop.mockClear();
    audioMock.play.mockClear();
    speechSpeakSpy = vi.fn();
    Object.defineProperty(window, 'speechSynthesis', {
      configurable: true,
      value: {
        speak: speechSpeakSpy,
        cancel: vi.fn(),
        getVoices: () => [],
      },
    });
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: {
        getUserMedia: vi.fn(async () => {
          const track: { readyState: 'live' | 'ended'; muted: boolean; enabled: boolean; stop: () => void } = {
            readyState: 'live',
            muted: false,
            enabled: true,
            stop() {
              track.readyState = 'ended';
            },
          };
          micMock.tracks.push(track);
          return {
            getTracks: () => [track],
            getAudioTracks: () => [track],
          } as unknown as MediaStream;
        }),
      },
    });
    window.history.replaceState({}, '', '/?testTiming=1&mode=voice&audioDebug=1');
    await db.delete();
    await db.open();
    await ensureSeed();
    await db.settings.update('settings', { responseMode: 'voice-caregiver-confirm' });
  });

  afterEach(() => {
    Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: originalDevices });
    Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: originalSpeech });
    vi.restoreAllMocks();
  });

  it('locks out sustained loud ambient noise with 0 false choices and ends mic tracks cleanly on मदतीने सुरू ठेवा', async () => {
    const user = userEvent.setup();
    render(<Communicate initialCategoryId="needs" onHome={() => undefined} onAddItem={() => undefined} />);
    await screen.findByRole('button', { name: mr['seed.use.stick'] }, { timeout: 8_000 });
    await waitFor(() => expect(document.querySelector('[data-flow-state="scan.listening"]')).not.toBeNull());
    await waitFor(() => expect(PcmCapture.start).toHaveBeenCalledTimes(1));

    // Advance past the 400 ms playback tail guard while feeding quiet frames so freshness stays true
    for (let step = 0; step < 5; step += 1) {
      await new Promise((resolve) => setTimeout(resolve, 100));
      await act(async () => {
        pushDb(-70, 5);
      });
    }
    await act(async () => {
      pushDb(-26, 175);
    });

    const card = await screen.findByRole('alert');
    expect(card.previousElementSibling).toHaveClass('bed-top');
    expect(card.querySelector('[data-noise="room"]')).toHaveTextContent(mr.noisy);
    expect(card).toHaveAttribute('data-lockout', 'ambient_noise_lockout');
    expect(card).toHaveTextContent(mr['noise.lockout']);
    expect(screen.getByTestId('judge-lockout')).toHaveTextContent('ambient_noise_lockout');
    expect(screen.queryByText(mr['mic.ready'])).not.toBeInTheDocument();
    expect(document.querySelector('[data-flow-state="confirm"]')).toBeNull();

    audioMock.stop.mockClear();
    await user.click(screen.getByRole('button', { name: mr['noise.lockout.partner'] }));
    await waitFor(() => {
      expect(document.querySelector('[data-response-mode="partner"]')).not.toBeNull();
    });
    expect(document.querySelector('[data-noise=room]')).toBeNull();
    expect(audioMock.stop).toHaveBeenCalled();
    expect(micMock.tracks.length).toBeGreaterThan(0);
    expect(micMock.tracks.every((track) => track.readyState === 'ended')).toBe(true);
    expect(speechSpeakSpy).not.toHaveBeenCalled();

    await waitFor(async () => {
      const traces = await listTraces();
      expect(traces.some((trace) => trace.lockoutReason === 'ambient_noise_lockout')).toBe(true);
    });
  }, 15_000);

  it('switches to close_mic preset from the lockout card, persists it, and admits near-field हा while rejecting room chatter', async () => {
    const user = userEvent.setup();
    render(<Communicate initialCategoryId="needs" onHome={() => undefined} onAddItem={() => undefined} />);
    await screen.findByRole('button', { name: mr['seed.use.stick'] }, { timeout: 8_000 });
    await waitFor(() => expect(document.querySelector('[data-flow-state="scan.listening"]')).not.toBeNull());
    await waitFor(() => expect(PcmCapture.start).toHaveBeenCalledTimes(1));

    for (let step = 0; step < 5; step += 1) {
      await new Promise((resolve) => setTimeout(resolve, 100));
      await act(async () => {
        pushDb(-70, 5);
      });
    }
    await act(async () => {
      pushDb(-26, 175);
    });

    await screen.findByRole('button', { name: mr['noise.lockout.closeMic'] });
    await user.click(screen.getByRole('button', { name: mr['noise.lockout.closeMic'] }));

    await waitFor(async () => {
      expect((await getSettings()).micPreset).toBe('close_mic');
    });
    await waitFor(() => expect(PcmCapture.start).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(document.querySelector('[data-flow-state="scan.listening"]')).not.toBeNull());
    expect(document.querySelector('[data-lockout="ambient_noise_lockout"]')).toBeNull();
    expect(document.querySelector('[data-noise=room]')).toBeNull();
    expect(document.querySelector('[data-judge-preset="close_mic"]')).not.toBeNull();

    for (let step = 0; step < 5; step += 1) {
      await new Promise((resolve) => setTimeout(resolve, 100));
      await act(async () => {
        pushDb(-35, 5);
      });
    }
    // Distant room chatter (-26 dBFS over -35 dBFS floor) must be rejected
    await act(async () => {
      pushDb(-35, 30);
      pushDb(-26, 16);
      pushDb(-35, 16);
    });
    expect(document.querySelector('[data-flow-state="possible"]')).toBeNull();
    expect(document.querySelector('[data-flow-state="confirm"]')).toBeNull();

    // Near-field हा (-14 dBFS over -35 dBFS floor) must be admitted cleanly
    await act(async () => {
      pushDb(-14, 16);
      pushDb(-35, 12);
    });
    await waitFor(() => {
      const flow = document.querySelector('[data-flow-state]')?.getAttribute('data-flow-state');
      expect(flow === 'possible' || flow === 'readback' || flow === 'confirm').toBe(true);
    });
    expect(speechSpeakSpy).not.toHaveBeenCalled();
  }, 15_000);
});
