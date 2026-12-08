import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { VocalDetector, type DetectorEvent } from '../input/detector';
import { cancelSpeech, onBrowserSpeech, pickMarathiVoice, speak } from './browserTts';

describe('Marathi voice choice', () => {
  it('prefers a local mr voice over a remote mr voice', () => {
    const remote = { lang: 'mr-IN', localService: false, name: 'remote' };
    const local = { lang: 'mr-IN', localService: true, name: 'local' };
    expect(pickMarathiVoice([remote, local])?.name).toBe('local');
    expect(pickMarathiVoice([local])?.name).toBe('local');
    expect(pickMarathiVoice([{ lang: 'mr-IN', localService: false, name: 'remote-only' }])).toBeNull();
    expect(pickMarathiVoice([{ lang: 'en-US', localService: true, name: 'english' }, remote])).toBeNull();
    expect(pickMarathiVoice([{ lang: 'mr-IN', name: 'unspecified' }])).toBeNull();
    expect(pickMarathiVoice([{ lang: 'hi-IN', localService: true, name: 'hindi' }])).toBeNull();
  });
});

type FakeUtterance = {
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
};

function bursts(events: DetectorEvent[]): Extract<DetectorEvent, { type: 'burst' }>[] {
  return events.filter((event): event is Extract<DetectorEvent, { type: 'burst' }> => event.type === 'burst');
}

describe('browser speech lifecycle', () => {
  const spoken: FakeUtterance[] = [];
  let now = 1_000;

  beforeEach(() => {
    spoken.length = 0;
    now = 1_000;
    vi.spyOn(performance, 'now').mockImplementation(() => now);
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

  async function flush() {
    await Promise.resolve();
    await Promise.resolve();
  }

  it('ignores a cancelled utterance late onerror while replacement speech is active', async () => {
    const detector = new VocalDetector({ noiseFloorDb: -60 });
    detector.arm();
    const ends: number[] = [];
    const offStart = onBrowserSpeech('start', () => detector.notifyPlaybackStart(now));
    const offEnd = onBrowserSpeech('end', () => {
      ends.push(now);
      detector.notifyPlaybackEnd(now);
    });
    try {
      void speak('एक');
      await flush();
      void speak('दोन');
      await flush();
      expect(spoken).toHaveLength(2);
      spoken[0]?.onerror?.();
      expect(ends).toEqual([]);
      const during: DetectorEvent[] = [];
      for (let t = now; t <= now + 800; t += 20) during.push(...detector.push({ t, db: -20 }));
      for (let t = now + 820; t <= now + 1100; t += 20) during.push(...detector.push({ t, db: -80 }));
      expect(bursts(during)).toEqual([]);
      now += 30_000;
      spoken[1]?.onend?.();
      expect(ends).toEqual([now]);
    } finally {
      offStart();
      offEnd();
    }
  });

  it('does not speak when cancelled while the Marathi voice lookup is still pending', async () => {
    const listeners = new Set<() => void>();
    let voices: SpeechSynthesisVoice[] = [];
    const synthSpeak = vi.fn();
    window.speechSynthesis = {
      getVoices: () => voices,
      speak: synthSpeak,
      cancel: () => undefined,
      addEventListener: (_type: string, listener: EventListener) => {
        listeners.add(listener as () => void);
      },
      removeEventListener: (_type: string, listener: EventListener) => {
        listeners.delete(listener as () => void);
      },
      pending: false,
      speaking: false,
      paused: false,
      pause: () => undefined,
      resume: () => undefined,
      onvoiceschanged: null,
    } as unknown as SpeechSynthesis;

    let settled = false;
    const pending = speak('एक').then(() => {
      settled = true;
    });
    expect(listeners.size).toBe(1);
    cancelSpeech();
    voices = [
      {
        lang: 'mr-IN',
        localService: true,
        name: 'Local Marathi',
        voiceURI: 'local-mr',
        default: true,
      } as SpeechSynthesisVoice,
    ];
    for (const listener of listeners) listener();
    await Promise.resolve();
    await Promise.resolve();
    expect(synthSpeak).not.toHaveBeenCalled();
    await pending;
    expect(settled).toBe(true);
  });

  it('keeps a burst inside the 400 ms tail quiet and counts only the live part that starts at +399 ms', async () => {
    const detector = new VocalDetector({ noiseFloorDb: -60 });
    detector.arm();
    const offStart = onBrowserSpeech('start', () => detector.notifyPlaybackStart(now));
    const offEnd = onBrowserSpeech('end', () => detector.notifyPlaybackEnd(now));
    try {
      void speak('एक');
      await flush();
      now = 5_000;
      spoken[0]?.onend?.();
      const end = 5_000;
      const inside: DetectorEvent[] = [];
      for (let t = end; t <= end + 400; t += 1) inside.push(...detector.push({ t, db: -20 }));
      for (let t = end + 401; t <= end + 700; t += 20) inside.push(...detector.push({ t, db: -80 }));
      expect(bursts(inside)).toEqual([]);

      const crossing = new VocalDetector({ noiseFloorDb: -60 });
      crossing.arm();
      crossing.notifyPlaybackStart(end);
      crossing.notifyPlaybackEnd(end);
      const events: DetectorEvent[] = [];
      for (let t = end + 399; t <= end + 560; t += 1) events.push(...crossing.push({ t, db: -20 }));
      for (let t = end + 580; t <= end + 760; t += 20) events.push(...crossing.push({ t, db: -80 }));
      const found = bursts(events);
      expect(found).toHaveLength(1);
      expect(found[0]?.start).toBe(end + 400);
    } finally {
      offStart();
      offEnd();
    }
  });
});
