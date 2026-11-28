import { useLiveQuery } from 'dexie-react-hooks';
import type { Settings } from '../domain/types';
import { db } from '../storage/db';
import { defaultSettings } from '../storage/settings';

export function useSettings(): Settings {
  const row = useLiveQuery(() => db.settings.get('settings'), []);
  if (!row) return defaultSettings;
  return { ...defaultSettings, ...row, id: 'settings' };
}
