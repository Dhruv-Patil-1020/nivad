import { createContext, useContext } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import type { Settings, UiLang } from '../domain/types';
import { db } from '../storage/db';
import { defaultSettings, mergeSettings } from '../storage/settings';

export type SettingsState = { settings: Settings; loaded: boolean };

export const UiLangContext = createContext<UiLang | null>(null);

/**
 * `loaded` stays false until IndexedDB has answered, so callers can avoid
 * showing or acting on the default response mode while the saved one loads.
 * A missing row resolves to `null`, which counts as loaded with defaults.
 */
export function useSettingsState(): SettingsState {
  const row = useLiveQuery(async () => (await db.settings.get('settings')) ?? null, []);
  if (row === undefined) return { settings: defaultSettings, loaded: false };
  if (row === null) return { settings: defaultSettings, loaded: true };
  return { settings: mergeSettings(row), loaded: true };
}

export function useSettings(): Settings {
  return useSettingsState().settings;
}

export function useUiLang(): UiLang {
  const fromContext = useContext(UiLangContext);
  const { settings } = useSettingsState();
  return fromContext ?? settings.uiLang;
}
