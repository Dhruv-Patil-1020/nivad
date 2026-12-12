import { clampCycles } from '../domain/cycles';
import { settledResultLine } from '../domain/resultLine';
import { mr } from '../domain/strings.mr';
import type { DailyChoice, DailyDecision, PriorityLayout, Settings } from '../domain/types';
import { db, omitUndefined, rememberWrite } from './db';

/** Two existing phrases. A caregiver can replace them. They are not a guessed evening plan. */
export const defaultDailyDecision: DailyDecision = {
  prompt: mr['decision.prompt'],
  choices: [
    { id: 'decision.radio', text: mr['seed.use.radio'], seedClipKey: 'seed.use.radio' },
    { id: 'decision.sleep', text: mr['seed.body.sleep'], seedClipKey: 'seed.body.sleep' },
  ],
};

export const defaultSettings: Settings = {
  id: 'settings',
  personName: mr['person.default'],
  resultLine: mr['result.line'],
  responseMode: 'partner',
  listenMs: 3500,
  cycles: 2,
  itemsPerPage: 4,
  noiseSuppression: true,
  micPreset: 'quiet_room',
  uiLang: 'mr',
  audioDebug: false,
  voicePreference: 'family-first',
  badDayMode: false,
  photosEnabled: false,
  photoSize: 'off',
  callBellLongPressOnly: true,
  callBellVoiceHoldEnabled: false,
  yamnetEnabled: true,
  personalCheckEnabled: false,
  personalThresholdOffset: 0,
  priorityLayout: 'preferences',
  favoriteIds: [],
  dailyDecision: defaultDailyDecision,
};

function favoriteIds(value: unknown, limit = 4): string[] {
  if (!Array.isArray(value)) return [];
  const ids = value.filter((id): id is string => typeof id === 'string' && id.trim().length > 0 && id.length <= 80);
  return [...new Set(ids.map((id) => id.trim()))].slice(0, limit);
}

function layoutOf(value: unknown): PriorityLayout {
  return value === 'needs' ? 'needs' : 'preferences';
}

function dailyDecisionOf(value: unknown): DailyDecision | undefined {
  if (value === null) return undefined;
  const source = value && typeof value === 'object' ? (value as Partial<DailyDecision>) : defaultDailyDecision;
  const prompt = typeof source.prompt === 'string' ? source.prompt.trim() : '';
  const raw = Array.isArray(source.choices) ? source.choices : [];
  const choices: DailyChoice[] = [];
  for (const row of raw) {
    if (!row || typeof row !== 'object') continue;
    const text = typeof row.text === 'string' ? row.text.trim() : '';
    const id = typeof row.id === 'string' ? row.id.trim() : '';
    if (!text || !id || text.length > 200 || id.length > 80) continue;
    const choice: DailyChoice = { id, text };
    if (typeof row.seedClipKey === 'string' && row.seedClipKey.trim()) choice.seedClipKey = row.seedClipKey.trim().slice(0, 80);
    choices.push(choice);
    if (choices.length === 4) break;
  }
  if (!prompt || choices.length < 2) return undefined;
  return { prompt: prompt.slice(0, 200), choices };
}

function normalizeSettings(settings: Settings): Settings {
  const photoSize = settings.photoSize === 'medium' || settings.photoSize === 'large' ? settings.photoSize : 'off';
  const line = settledResultLine(settings.personName, settings.resultLine, settings.resultLineCustomized);
  const next: Settings = {
    ...settings,
    cycles: clampCycles(settings.cycles),
    badDayMode: settings.badDayMode === true,
    micPreset: settings.micPreset === 'close_mic' ? 'close_mic' : 'quiet_room',
    uiLang: settings.uiLang === 'en' ? 'en' : 'mr',
    photosEnabled: settings.photosEnabled === true && photoSize !== 'off',
    photoSize,
    resultLine: line.resultLine,
    resultLineCustomized: line.resultLineCustomized,
    callBellLongPressOnly: settings.callBellLongPressOnly === true,
    callBellVoiceHoldEnabled: settings.callBellVoiceHoldEnabled === true,
    yamnetEnabled: settings.yamnetEnabled !== false,
    personalCheckEnabled: settings.personalCheckEnabled === true,
    personalThresholdOffset: Number.isFinite(settings.personalThresholdOffset) ? settings.personalThresholdOffset : 0,
    priorityLayout: layoutOf(settings.priorityLayout),
    favoriteIds: favoriteIds(settings.favoriteIds),
    dailyDecision: dailyDecisionOf(settings.dailyDecision),
    retiredSeedIds: favoriteIds(settings.retiredSeedIds, 100),
  };
  if (next.responseMode !== 'voice') return next;
  return { ...next, responseMode: 'voice-caregiver-confirm' };
}

export function mergeSettings(row?: Partial<Settings> | null): Settings {
  return normalizeSettings({ ...defaultSettings, ...row, id: 'settings' });
}

export async function getSettings(): Promise<Settings> {
  const row = await db.settings.get('settings');
  return mergeSettings(row);
}

export async function updateSettings(patch: Partial<Omit<Settings, 'id'>>): Promise<Settings> {
  const next = await db.transaction('rw', db.settings, async () => {
    const current = await db.settings.get('settings');
    const merged: Settings = mergeSettings({ ...current, ...patch });
    await db.settings.put(omitUndefined(merged));
    return merged;
  });
  rememberWrite();
  return next;
}
