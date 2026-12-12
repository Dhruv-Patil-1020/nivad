import { CASCADE_VERDICTS } from '../audio/input/cascadeGate';
import { en } from './strings.en';
import { mr, type MarathiKey } from './strings.mr';
import type { UiLang } from './types';

export function t(key: MarathiKey, lang: UiLang = 'en'): string {
  return lang === 'mr' ? mr[key] : en[key];
}

export function displayPersonName(personName: string, lang: UiLang): string {
  if (lang === 'en' && personName.trim() === mr['person.default']) {
    return en['person.default'];
  }
  return personName;
}

export function displayResultLine(resultLine: string, personName: string, lang: UiLang): string {
  if (lang === 'mr') return resultLine;
  const trimmed = resultLine.trim();
  if (trimmed === mr['result.line']) return en['result.line'];
  const autoSuffix = ` · ${mr['result.line']}`;
  if (trimmed.endsWith(autoSuffix)) {
    const prefix = trimmed.slice(0, -autoSuffix.length);
    if (prefix === personName.trim()) {
      return `${displayPersonName(personName, 'en')} · ${en['result.line']}`;
    }
  }
  return resultLine;
}

export function displayItemLabel(
  item: { id: string; labelMr: string; labelEn?: string },
  lang: UiLang,
): string {
  if (lang === 'mr') return item.labelMr;
  const seedKey = item.id as MarathiKey;
  if (seedKey in en && mr[seedKey] === item.labelMr) {
    return en[seedKey];
  }
  return item.labelEn?.trim() || item.labelMr;
}

export function displayDecisionPrompt(prompt: string, lang: UiLang): string {
  if (lang === 'en' && prompt.trim() === mr['decision.prompt']) {
    return en['decision.prompt'];
  }
  return prompt;
}

export function displayDecisionChoice(
  choice: { text: string; seedClipKey?: string },
  lang: UiLang,
): string {
  if (lang === 'mr') return choice.text;
  if (choice.seedClipKey) {
    const key = choice.seedClipKey as MarathiKey;
    if (key in en && mr[key] === choice.text) return en[key];
  }
  return choice.text;
}

export function optionLabel(option: { labelMr: string; labelEn?: string }, lang: UiLang): string {
  if (lang === 'mr') return option.labelMr;
  return option.labelEn?.trim() || option.labelMr;
}

const verdictEn: Record<string, string> = {
  [CASCADE_VERDICTS.cough]: 'Cough: rejected',
  [CASCADE_VERDICTS.tv]: 'TV/Music: rejected',
  [CASCADE_VERDICTS.other]: 'Other sound: rejected',
  [CASCADE_VERDICTS.otherHa]: 'Other Ha: rejected',
  [CASCADE_VERDICTS.unavailable]: 'Filter unavailable',
  [CASCADE_VERDICTS.accept]: 'Ha: accepted',
};

export function displayVerdict(verdict: string | null | undefined, lang: UiLang): string {
  if (!verdict) return '—';
  if (lang === 'mr') return verdict;
  return verdictEn[verdict] ?? verdict;
}

const errorMapEn: Record<string, string> = {
  [mr['err.mic-denied']]: en['err.mic-denied'],
  [mr['err.mic-missing']]: en['err.mic-missing'],
  [mr['err.mic-busy']]: en['err.mic-busy'],
  [mr['err.audio']]: en['err.audio'],
  [mr['err.no-voice']]: en['err.no-voice'],
  [mr['record.unsupported']]: en['record.unsupported'],
  [mr['cal.warn']]: en['cal.warn'],
  [mr['cal.missed']]: en['cal.missed'],
  [mr['answer.ordered']]: en['answer.ordered'],
  [mr['answer.coming']]: en['answer.coming'],
  [mr['answer.later']]: en['answer.later'],
  [mr['answer.check']]: en['answer.check'],
};

export function displayMappedText(text: string | null | undefined, lang: UiLang): string {
  if (!text) return '';
  if (lang === 'mr') return text;
  return errorMapEn[text] ?? text;
}
