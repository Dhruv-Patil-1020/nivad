import { useLiveQuery } from 'dexie-react-hooks';
import type { Settings } from '../domain/types';
import { db } from '../storage/db';
import { defaultSettings } from '../storage/settings';

export type SettingsState = { settings: Settings; loaded: boolean };

/**
 * `loaded` stays false until IndexedDB has answered, so callers can avoid
 * showing or acting on the default response mode while the saved one loads.
 * A missing row resolves to `null`, which counts as loaded with defaults.
 */
export function useSettingsState(): SettingsState {
  const row = useLiveQuery(async () => (await db.settings.get('settings')) ?? null, []);
  if (row === undefined) return { settings: defaultSettings, loaded: false };
  if (row === null) return { settings: defaultSettings, loaded: true };
  return { settings: { ...defaultSettings, ...row, id: 'settings' }, loaded: true };
}

export function useSettings(): Settings {
  return useSettingsState().settings;
}
