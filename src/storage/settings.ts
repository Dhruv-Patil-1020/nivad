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
};

function normalizeSettings(settings: Settings): Settings {
  if (settings.responseMode !== 'voice') return settings;
  return { ...settings, responseMode: 'voice-caregiver-confirm' };
}

export async function getSettings(): Promise<Settings> {
  const row = await db.settings.get('settings');
  return normalizeSettings({ ...defaultSettings, ...row, id: 'settings' });
}

export async function updateSettings(patch: Partial<Omit<Settings, 'id'>>): Promise<Settings> {
  const next = await db.transaction('rw', db.settings, async () => {
    const current = await db.settings.get('settings');
    const merged: Settings = normalizeSettings({ ...defaultSettings, ...current, ...patch, id: 'settings' });
    await db.settings.put(omitUndefined(merged));
    return merged;
  });
  rememberWrite();
  return next;
}
