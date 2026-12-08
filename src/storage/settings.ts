import { clampCycles } from '../domain/cycles';
import { settledResultLine } from '../domain/resultLine';
import { mr } from '../domain/strings.mr';
import type { Settings } from '../domain/types';
import { db, omitUndefined, rememberWrite } from './db';

export const defaultSettings: Settings = {
  id: 'settings',
  personName: mr['person.default'],
  resultLine: mr['result.line'],
  responseMode: 'voice-caregiver-confirm',
  listenMs: 3500,
  cycles: 2,
  itemsPerPage: 4,
  noiseSuppression: true,
  audioDebug: false,
  voicePreference: 'family-first',
  badDayMode: false,
  photosEnabled: false,
  photoSize: 'off',
  callBellLongPressOnly: true,
  callBellVoiceHoldEnabled: false,
  yamnetEnabled: true,
  personalCheckEnabled: true,
  personalThresholdOffset: 0,
};

function normalizeSettings(settings: Settings): Settings {
  const photoSize = settings.photoSize === 'medium' || settings.photoSize === 'large' ? settings.photoSize : 'off';
  const line = settledResultLine(settings.personName, settings.resultLine, settings.resultLineCustomized);
  const next: Settings = {
    ...settings,
    cycles: clampCycles(settings.cycles),
    badDayMode: settings.badDayMode === true,
    photosEnabled: settings.photosEnabled === true && photoSize !== 'off',
    photoSize,
    resultLine: line.resultLine,
    resultLineCustomized: line.resultLineCustomized,
    callBellLongPressOnly: settings.callBellLongPressOnly === true,
    callBellVoiceHoldEnabled: settings.callBellVoiceHoldEnabled === true,
    yamnetEnabled: settings.yamnetEnabled !== false,
    personalCheckEnabled: settings.personalCheckEnabled !== false,
    personalThresholdOffset: Number.isFinite(settings.personalThresholdOffset) ? settings.personalThresholdOffset : 0,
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
