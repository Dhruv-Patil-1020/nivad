import Dexie from 'dexie';
import { beforeEach, describe, expect, it } from 'vitest';
import { db } from './db';
import { ensureSeed } from './items';
import { defaultSettings, getSettings } from './settings';

beforeEach(async () => {
  await db.delete();
  db.close();
});

describe('Dexie v1 to v2', () => {
  it('keeps items and selections and maps use and food to needs', async () => {
    const legacy = new Dexie('nivad');
    legacy.version(1).stores({
      items: 'id, categoryId, archived, defaultOrder',
      selections: 'id, itemId, at, bucket, outcome',
      settings: 'id',
    });
    await legacy.open();
    await legacy.table('items').add({
      id: 'kept',
      categoryId: 'use',
      labelMr: 'काठी',
      defaultOrder: 0,
      archived: 0,
      createdAt: 1,
      updatedAt: 1,
      seedClipKey: 'seed.use.stick',
    });
    await legacy.table('selections').add({
      id: 'sel',
      itemId: 'kept',
      categoryId: 'food',
      at: 5,
      bucket: 'morning',
      outcome: 'confirmed',
      method: 'touch',
    });
    await legacy.table('settings').put({
      id: 'settings',
      personName: 'आबा',
      resultLine: 'आबांनी हे निवडलं',
      responseMode: 'voice-caregiver-confirm',
      listenMs: 3500,
      cycles: 2,
      itemsPerPage: 4,
      noiseSuppression: true,
      audioDebug: false,
      voicePreference: 'family-first',
    });
    legacy.close();

    await db.open();
    const item = await db.items.get('kept');
    expect(item?.categoryId).toBe('needs');
    expect(item?.labelMr).toBe('काठी');
    expect(item?.seedClipKey).toBe('seed.use.stick');
    expect((await db.selections.get('sel'))?.categoryId).toBe('needs');
    await expect(getSettings()).resolves.toMatchObject({
      photosEnabled: false,
      badDayMode: false,
      photoSize: 'off',
      personName: 'आबा',
    });
    expect(await db.todayCards.count()).toBe(0);
    expect(await db.answerBacks.count()).toBe(0);
    expect(await db.enrollment.count()).toBe(0);
    expect(await db.traces.count()).toBe(0);
  });

  it('migrates leftover use and food rows when the library is already seeded', async () => {
    await db.open();
    await db.settings.put({ ...defaultSettings, seededAt: 1 });
    await db.items.put({
      id: 'old-food',
      categoryId: 'food',
      labelMr: 'चहा',
      defaultOrder: 1,
      archived: 0,
      createdAt: 1,
      updatedAt: 1,
      seedClipKey: 'seed.food.tea',
    } as never);
    await ensureSeed();
    expect((await db.items.get('old-food'))?.categoryId).toBe('needs');
    expect((await db.items.get('old-food'))?.seedClipKey).toBe('seed.food.tea');
  });
});
