import { beforeEach, describe, expect, it } from 'vitest';
import { mr } from '../domain/strings.mr';
import type { Settings } from '../domain/types';
import { db } from './db';
import { defaultSettings, getSettings, updateSettings } from './settings';

function withoutVoiceOptIn(row: Settings): Settings {
  const stored: Partial<Settings> = { ...row };
  delete stored.callBellVoiceHoldEnabled;
  delete stored.resultLineCustomized;
  return stored as Settings;
}

beforeEach(async () => {
  await db.delete();
  await db.open();
});

describe('settings', () => {
  it('returns the shipped defaults before anything is saved', async () => {
    await expect(getSettings()).resolves.toMatchObject({
      id: 'settings',
      personName: 'आजोबा',
      resultLine: 'निवड नोंदवली',
      responseMode: 'partner',
      listenMs: 3500,
      cycles: 2,
      itemsPerPage: 4,
      voicePreference: 'family-first',
      badDayMode: false,
      photosEnabled: false,
      photoSize: 'off',
      callBellLongPressOnly: true,
      callBellVoiceHoldEnabled: false,
      resultLineCustomized: false,
      personalCheckEnabled: false,
      noiseSuppression: true,
      micPreset: 'quiet_room',
      uiLang: 'mr',
      yamnetEnabled: true,
    });
  });

  it('reads a legacy voice mode as caregiver confirm', async () => {
    await db.settings.put({ ...defaultSettings, responseMode: 'voice' });
    await expect(getSettings()).resolves.toMatchObject({ responseMode: 'voice-caregiver-confirm' });
  });

  it('clamps stored cycles to 1–5 and keeps 2 when the value is missing', async () => {
    expect((await getSettings()).cycles).toBe(2);
    await updateSettings({ cycles: 9 });
    expect((await getSettings()).cycles).toBe(5);
    await updateSettings({ cycles: 0 });
    expect((await getSettings()).cycles).toBe(1);
  });

  it('updates the person name and keeps the other defaults', async () => {
    await updateSettings({ personName: 'आई' });
    const settings = await getSettings();
    expect(settings.personName).toBe('आई');
    expect(settings.listenMs).toBe(3500);
    expect(settings.itemsPerPage).toBe(4);
  });

  it('keeps a legacy callBellLongPressOnly false row from enabling voice holds until an explicit opt-in', async () => {
    await db.settings.put(
      withoutVoiceOptIn({
        ...defaultSettings,
        callBellLongPressOnly: false,
      }),
    );
    const upgraded = await getSettings();
    expect(upgraded.callBellVoiceHoldEnabled).toBe(false);
    await updateSettings({ listenMs: 4000 });
    expect((await getSettings()).callBellVoiceHoldEnabled).toBe(false);
    await updateSettings({ callBellVoiceHoldEnabled: true });
    expect((await getSettings()).callBellVoiceHoldEnabled).toBe(true);
  });

  it('migrates a pre-editor निवड नोंदवली row to the stored name and follows a later rename', async () => {
    await db.settings.put(
      withoutVoiceOptIn({
        ...defaultSettings,
        personName: 'आई',
        resultLine: mr['result.line'],
      }),
    );
    const migrated = await getSettings();
    expect(migrated.personName).toBe('आई');
    expect(migrated.resultLine).toBe('आई · निवड नोंदवली');
    expect(migrated.resultLineCustomized).toBe(false);
    await updateSettings({ personName: 'मुलगा' });
    const renamed = await getSettings();
    expect(renamed.personName).toBe('मुलगा');
    expect(renamed.resultLine).toBe('मुलगा · निवड नोंदवली');
    expect(renamed.resultLineCustomized).toBe(false);
  });

  it('keeps an explicit custom result line, including the built-in sentence, across a rename and reload', async () => {
    await db.settings.put({
      ...defaultSettings,
      personName: 'आबा',
      resultLine: mr['result.line'],
      resultLineCustomized: true,
    });
    await updateSettings({ personName: 'मुलगा' });
    const renamed = await getSettings();
    expect(renamed.personName).toBe('मुलगा');
    expect(renamed.resultLine).toBe(mr['result.line']);
    expect(renamed.resultLineCustomized).toBe(true);
    const reloaded = await getSettings();
    expect(reloaded.resultLine).toBe(mr['result.line']);
    expect(reloaded.resultLineCustomized).toBe(true);
  });

  it('persists close_mic preset and falls back invalid values to quiet_room', async () => {
    await updateSettings({ micPreset: 'close_mic' });
    expect((await getSettings()).micPreset).toBe('close_mic');
    await db.settings.put({ ...defaultSettings, micPreset: 'unknown' as never });
    expect((await getSettings()).micPreset).toBe('quiet_room');
  });

  it('persists English and falls back invalid uiLang values to Marathi', async () => {
    expect((await getSettings()).uiLang).toBe('mr');
    await updateSettings({ uiLang: 'en' });
    expect((await getSettings()).uiLang).toBe('en');
    await db.settings.put({ ...defaultSettings, uiLang: 'fr' as never });
    expect((await getSettings()).uiLang).toBe('mr');
  });
});
