import { estimateMs } from '../../domain/flow/timing';

export type ListedVoice = { lang: string; localService?: boolean };

export function normaliseLang(lang: string): string {
  return lang.toLowerCase().replaceAll('_', '-');
}

/** First voice whose language starts with "mr". English and Hindi are never selected. */
export function hasMarathiVoice(voices: readonly ListedVoice[]): boolean {
  return pickMarathiVoice(voices) !== null;
}

/** A Marathi voice is usable only when the OS speaks it on this device. */
export function pickMarathiVoice<T extends ListedVoice>(voices: readonly T[]): T | null {
  const marathi = voices.filter((voice) => normaliseLang(voice.lang).startsWith('mr'));
  return marathi.find((voice) => voice.localService === true) ?? null;
}

type SpeechNotice = 'start' | 'end';

const speechListeners: Record<SpeechNotice, Set<() => void>> = {
  start: new Set(),
  end: new Set(),
};

/** Same start/end moments the shared player gives the mic tail guard. */
export function onBrowserSpeech(event: SpeechNotice, listener: () => void): () => void {
  speechListeners[event].add(listener);
  return () => speechListeners[event].delete(listener);
}

function emitSpeech(event: SpeechNotice): void {
  for (const listener of speechListeners[event]) listener();
}

let speechOpen = false;

function markSpeechStart(): void {
  if (speechOpen) return;
  speechOpen = true;
  emitSpeech('start');
}

function markSpeechEnd(): void {
  if (!speechOpen) return;
  speechOpen = false;
  emitSpeech('end');
}

export function getMarathiVoice(timeoutMs = 1500): Promise<SpeechSynthesisVoice | null> {
  const synth = typeof window === 'undefined' ? undefined : window.speechSynthesis;
  if (!synth) return Promise.resolve(null);
  const ready = pickMarathiVoice(synth.getVoices());
  if (ready) return Promise.resolve(ready);
  return new Promise((resolve) => {
    const finish = (voice: SpeechSynthesisVoice | null) => {
      window.clearTimeout(timer);
      synth.removeEventListener('voiceschanged', onChange);
      resolve(voice);
    };
    const onChange = () => {
      const voice = pickMarathiVoice(synth.getVoices());
      if (voice) finish(voice);
    };
    const timer = window.setTimeout(() => finish(pickMarathiVoice(synth.getVoices())), timeoutMs);
    synth.addEventListener('voiceschanged', onChange);
  });
}

let speechGeneration = 0;
let active: { finish: () => void; generation: number } | null = null;

/** Resolves on the later of onend and estimateMs, and never later than estimate + 2 s. */
export function speak(text: string): Promise<void> {
  const generation = ++speechGeneration;
  return getMarathiVoice().then((voice) => {
    if (generation !== speechGeneration) return;
    if (!voice || !normaliseLang(voice.lang).startsWith('mr')) {
      return Promise.reject(new Error('no marathi voice'));
    }
    const synth = window.speechSynthesis;
    const estimate = estimateMs(text);
    const previous = active;
    active = null;
    previous?.finish();
    return new Promise<void>((resolve) => {
      const started = performance.now();
      let settled = false;
      let cap = 0;
      const finish = () => {
        if (settled) return;
        settled = true;
        window.clearTimeout(cap);
        if (active?.generation === generation) active = null;
        resolve();
      };
      const current = () => generation === speechGeneration;
      if (!current()) {
        resolve();
        return;
      }
      active = { finish, generation };
      const utter = new SpeechSynthesisUtterance(text);
      utter.voice = voice;
      utter.lang = voice.lang;
      utter.onstart = () => {
        if (!current()) return;
        markSpeechStart();
      };
      utter.onend = () => {
        if (!current()) return;
        markSpeechEnd();
        const elapsed = performance.now() - started;
        if (elapsed >= estimate) finish();
        else window.setTimeout(finish, estimate - elapsed);
      };
      utter.onerror = () => {
        if (!current()) return;
        markSpeechEnd();
        finish();
      };
      cap = window.setTimeout(() => {
        if (!current()) return;
        synth.cancel();
        markSpeechEnd();
        finish();
      }, estimate + 2000);
      synth.cancel();
      if (!current()) {
        finish();
        return;
      }
      synth.speak(utter);
      if (current()) markSpeechStart();
    });
  });
}

export function cancelSpeech(): void {
  speechGeneration += 1;
  if (typeof window !== 'undefined' && window.speechSynthesis) window.speechSynthesis.cancel();
  markSpeechEnd();
  const current = active;
  active = null;
  current?.finish();
}
