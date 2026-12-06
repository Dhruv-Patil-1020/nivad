import { beforeEach, describe, expect, it } from 'vitest';
import { db } from './db';
import { defaultSettings, getSettings, updateSettings } from './settings';

beforeEach(async () => {
  await db.delete();
  await db.open();
});

describe('settings', () => {
  it('returns the blueprint defaults before anything is saved', async () => {
    await expect(getSettings()).resolves.toMatchObject({
      id: 'settings',
      personName: 'आबा',
      resultLine: 'आबांनी हे निवडलं',
      responseMode: 'voice-caregiver-confirm',
      listenMs: 3500,
      cycles: 2,
      itemsPerPage: 4,
      voicePreference: 'family-first',
      badDayMode: false,
      photosEnabled: false,
      photoSize: 'off',
      callBellLongPressOnly: false,
    });
  });

  it('reads a legacy voice mode as caregiver confirm', async () => {
    await db.settings.put({ ...defaultSettings, responseMode: 'voice' });
    await expect(getSettings()).resolves.toMatchObject({ responseMode: 'voice-caregiver-confirm' });
  });

  it('updates the person name and keeps the other defaults', async () => {
    await updateSettings({ personName: 'आई' });
    const settings = await getSettings();
    expect(settings.personName).toBe('आई');
    expect(settings.listenMs).toBe(3500);
    expect(settings.itemsPerPage).toBe(4);
  });
});
