import { act, render, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defaultSettings } from '../storage/settings';

const pcm = vi.hoisted(() => ({
  stored: [] as number[],
  onPcm: ((_db: number, _samples: Float32Array) => undefined) as (db: number, samples: Float32Array) => void,
}));

vi.mock('../audio/clips', () => ({
  loadClipManifest: vi.fn(async () => undefined),
  clipUrlFor: () => null,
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
        pcm.onPcm = (_level, samples) => {
          for (const value of samples) pcm.stored.push(value);
          cb(_level, samples);
        };
        return { ring: () => Float32Array.from(pcm.stored), stop: async () => new Float32Array() };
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
    ensureYamnet: vi.fn(async () => 'ready' as const),
    classifySlice: vi.fn(() => ({
      status: 'ready' as const,
      top: [{ label: 'Speech', score: 0.8 }],
      topClass: 'Speech',
      rejected: false,
      fault: 'none' as const,
    })),
  };
});

vi.mock('../storage/settings', async () => {
  const actual = await vi.importActual<typeof import('../storage/settings')>('../storage/settings');
  return {
    ...actual,
    getSettings: vi.fn(async () => ({
      ...actual.defaultSettings,
      calibration: {
        noiseFloorDb: -60,
        haPeakDb: -18,
        haMedianMs: 350,
        marginDb: 15,
        thresholdDb: -45,
        at: 1,
        device: 'vitest',
      },
    })),
  };
});

import { VocalDetector, type DetectorEvent } from '../audio/input/detector';
import { PcmCapture } from '../audio/input/pcmCapture';
import { cancelSpeech, speak } from '../audio/output/browserTts';
import { useFlowRunner } from './useFlowRunner';
import { useVocalSwitch } from './useVocalSwitch';

type FakeUtterance = {
  text: string;
  lang: string;
  voice: SpeechSynthesisVoice | null;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
};

function push(kind: 'loud' | 'quiet', frames: number) {
  const sample = kind === 'loud' ? 0.5 : 0;
  for (let i = 0; i < frames; i += 1) pcm.onPcm(0, new Float32Array(320).fill(sample));
}

const runnerSnapshot = {
  items: [],
  settings: { ...defaultSettings, responseMode: 'voice-caregiver-confirm' as const },
};
const runnerAudio = {
  unlock: () => undefined,
  play: () => new Promise<void>(() => undefined),
  stop: () => undefined,
  on: () => () => undefined,
};
const runnerManifest = { urlFor: () => null };

function Harness({ onSound }: { onSound: () => void }) {
  const vocal = useVocalSwitch({
    enabled: true,
    noiseSuppression: true,
    onSound,
    onSustained: () => undefined,
    onError: () => undefined,
  });
  useFlowRunner({
    snapshot: runnerSnapshot,
    audio: runnerAudio,
    mic: vocal.mic,
    manifest: runnerManifest,
    search: '?testTiming=1&mode=voice',
  });
  return null;
}

describe('browser TTS tail guard', () => {
  const spoken: FakeUtterance[] = [];
  let now = 1_000;
  let clock: 'run' | 'freeze' = 'run';

  beforeEach(() => {
    pcm.stored.length = 0;
    spoken.length = 0;
    now = 1_000;
    clock = 'run';
    vi.spyOn(performance, 'now').mockImplementation(() => {
      if (clock === 'run') now += 1;
      return now;
    });
    class Utterance {
      text = '';
      lang = '';
      voice: SpeechSynthesisVoice | null = null;
      onstart: (() => void) | null = null;
      onend: (() => void) | null = null;
      onerror: (() => void) | null = null;
    }
    const voice = {
      lang: 'mr-IN',
      localService: true,
      name: 'Local Marathi',
      voiceURI: 'local-mr',
      default: true,
    } as SpeechSynthesisVoice;
    window.speechSynthesis = {
      getVoices: () => [voice],
      speak: (utterance: SpeechSynthesisUtterance) => {
        spoken.push(utterance as unknown as FakeUtterance);
      },
      cancel: () => undefined,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
      pending: false,
      speaking: false,
      paused: false,
      pause: () => undefined,
      resume: () => undefined,
      onvoiceschanged: null,
    } as unknown as SpeechSynthesis;
    window.SpeechSynthesisUtterance = Utterance as unknown as typeof SpeechSynthesisUtterance;
  });

  afterEach(() => {
    cancelSpeech();
    vi.restoreAllMocks();
  });

  it('suppresses a burst inside 400 ms after browser TTS and accepts one after', async () => {
    const onSound = vi.fn();
    render(<Harness onSound={onSound} />);
    await waitFor(() => expect(PcmCapture.start).toHaveBeenCalled());

    let ended = 0;
    async function finishSpeech() {
      await waitFor(() => expect(spoken.length).toBeGreaterThan(ended));
      clock = 'freeze';
      now += 30_000;
      spoken[ended]?.onend?.();
      ended += 1;
      await act(async () => {
        await Promise.resolve();
        await Promise.resolve();
        await Promise.resolve();
      });
    }

    await finishSpeech();
    await finishSpeech();

    push('loud', 16);
    push('quiet', 8);
    expect(onSound).not.toHaveBeenCalled();

    push('quiet', 12);
    push('loud', 16);
    push('quiet', 12);
    await waitFor(() => expect(onSound).toHaveBeenCalled());
  });

  async function flush() {
    await Promise.resolve();
    await Promise.resolve();
  }

  it('stays disarmed when a cancelled utterance fires onerror during replacement speech', async () => {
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
    act(() => result.current.mic.arm());
    void speak('एक');
    await flush();
    void speak('दोन');
    await flush();
    expect(spoken.length).toBeGreaterThanOrEqual(2);
    clock = 'freeze';
    spoken[0]?.onerror?.();
    push('loud', 40);
    push('quiet', 10);
    expect(onSound).not.toHaveBeenCalled();
  });

  it('suppresses a burst wholly inside the 400 ms tail and accepts one that crosses it', async () => {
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
    act(() => result.current.mic.arm());
    void speak('एक');
    await flush();
    clock = 'freeze';
    now += 30_000;
    spoken.at(-1)?.onend?.();
    push('loud', 21);
    push('quiet', 10);
    expect(onSound).not.toHaveBeenCalled();
  });

  it('accepts a burst that starts inside the tail and continues past 400 ms', async () => {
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
    act(() => result.current.mic.arm());
    void speak('एक');
    await flush();
    clock = 'freeze';
    now += 30_000;
    spoken.at(-1)?.onend?.();
    push('quiet', 19);
    push('loud', 10);
    push('quiet', 8);
    await waitFor(() => expect(onSound).toHaveBeenCalledOnce());
  });
});

function bursts(events: DetectorEvent[]): Extract<DetectorEvent, { type: 'burst' }>[] {
  return events.filter((event): event is Extract<DetectorEvent, { type: 'burst' }> => event.type === 'burst');
}

describe('VocalDetector tail documented by the speech guard', () => {
  it('ignores sound at +399 ms and starts a burst only at +400 ms', () => {
    const end = 1_000;
    const inside = new VocalDetector({ noiseFloorDb: -60 });
    inside.arm();
    inside.notifyPlaybackEnd(end);
    const held: DetectorEvent[] = [];
    for (let t = end; t <= end + 400; t += 1) held.push(...inside.push({ t, db: -20 }));
    for (let t = end + 420; t <= end + 700; t += 20) held.push(...inside.push({ t, db: -80 }));
    expect(bursts(held)).toEqual([]);

    const crossing = new VocalDetector({ noiseFloorDb: -60 });
    crossing.arm();
    crossing.notifyPlaybackEnd(end);
    const events: DetectorEvent[] = [];
    for (let t = end + 399; t <= end + 560; t += 1) events.push(...crossing.push({ t, db: -20 }));
    for (let t = end + 580; t <= end + 760; t += 20) events.push(...crossing.push({ t, db: -80 }));
    const found = bursts(events);
    expect(found).toHaveLength(1);
    expect(found[0]?.start).toBe(end + 400);
  });
});
