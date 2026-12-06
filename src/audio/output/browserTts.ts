import { estimateMs } from '../../domain/flow/timing';

export type ListedVoice = { lang: string; localService?: boolean };

export function normaliseLang(lang: string): string {
  return lang.toLowerCase().replaceAll('_', '-');
}

/** First voice whose language starts with "mr". English and Hindi are never selected. */
export function hasMarathiVoice(voices: readonly ListedVoice[]): boolean {
  return pickMarathiVoice(voices) !== null;
}

export function pickMarathiVoice<T extends ListedVoice>(voices: readonly T[]): T | null {
  const marathi = voices.filter((voice) => normaliseLang(voice.lang).startsWith('mr'));
  return marathi.find((voice) => voice.localService === true) ?? marathi[0] ?? null;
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

let active: { finish: () => void } | null = null;

/** Resolves on the later of onend and estimateMs, and never later than estimate + 2 s. */
export function speak(text: string): Promise<void> {
  return getMarathiVoice().then((voice) => {
    if (!voice || !normaliseLang(voice.lang).startsWith('mr')) {
      return Promise.reject(new Error('no marathi voice'));
    }
    const synth = window.speechSynthesis;
    const estimate = estimateMs(text);
    return new Promise<void>((resolve) => {
      const started = performance.now();
      let settled = false;
      const finish = () => {
        if (settled) return;
        settled = true;
        window.clearTimeout(cap);
        if (active?.finish === finish) active = null;
        resolve();
      };
      active = { finish };
      const utter = new SpeechSynthesisUtterance(text);
      utter.voice = voice;
      utter.lang = voice.lang;
      utter.onend = () => {
        const elapsed = performance.now() - started;
        if (elapsed >= estimate) finish();
        else window.setTimeout(finish, estimate - elapsed);
      };
      utter.onerror = () => finish();
      const cap = window.setTimeout(() => {
        synth.cancel();
        finish();
      }, estimate + 2000);
      synth.cancel();
      synth.speak(utter);
    });
  });
}

export function cancelSpeech(): void {
  if (typeof window !== 'undefined' && window.speechSynthesis) window.speechSynthesis.cancel();
  const current = active;
  active = null;
  current?.finish();
}
