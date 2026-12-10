import path from 'node:path';
import type { Page } from '@playwright/test';
import { expect, test } from './fixture';
import { embeddingOf, enrollmentRow, readWav16k } from './sliceEmbed';
import { disableSavedYamnet } from './voice';

const faultUrls = [
  '',
  '?testTiming=1',
  '?testTiming=1&mode=voice',
  '?testTiming=1&mode=voice&cascade=1',
  '?testTiming=1&mode=voice&cascade=0',
  '?audioDebug=1',
  '?testTiming=1&mode=voice&audioDebug=1',
  '?testTiming=1&mode=voice&cascade=0&audioDebug=1',
  '?testTiming=1&mode=voice&cascade=1&audioDebug=1',
];

const enroll = [1, 2, 3, 4, 5].map((index) =>
  embeddingOf(readWav16k(path.resolve(`tests/fixtures/audio/enroll-ha-${index}.wav`))),
);

async function confirmedCount(page: Page): Promise<number> {
  return page.evaluate(async () => {
    const rows = await new Promise<Array<{ outcome?: string }>>((resolve, reject) => {
      const open = indexedDB.open('nivad');
      open.onerror = () => reject(open.error);
      open.onsuccess = () => {
        const db = open.result;
        if (!db.objectStoreNames.contains('selections')) {
          resolve([]);
          return;
        }
        const get = db.transaction('selections', 'readonly').objectStore('selections').getAll();
        get.onerror = () => reject(get.error);
        get.onsuccess = () => resolve(get.result as Array<{ outcome?: string }>);
      };
    });
    return rows.filter((row) => row.outcome === 'confirmed').length;
  });
}

async function savedYamnet(page: Page): Promise<boolean | undefined> {
  return page.evaluate(async () => {
    const row = await new Promise<Record<string, unknown> | undefined>((resolve, reject) => {
      const open = indexedDB.open('nivad');
      open.onerror = () => reject(open.error);
      open.onsuccess = () => {
        const db = open.result;
        if (!db.objectStoreNames.contains('settings')) {
          resolve(undefined);
          return;
        }
        const get = db.transaction('settings', 'readonly').objectStore('settings').get('settings');
        get.onerror = () => reject(get.error);
        get.onsuccess = () => resolve(get.result as Record<string, unknown> | undefined);
      };
    });
    if (!row || !('yamnetEnabled' in row)) return undefined;
    return row.yamnetEnabled === true;
  });
}

async function expectFaultHolds(page: Page, search: string): Promise<void> {
  await page.goto(search ? `/${search}` : '/');
  const saved = await savedYamnet(page);
  expect(saved === undefined || saved === true).toBe(true);
  await page.getByRole('button', { name: 'माझ्या गरजा', exact: true }).click();
  const voiceRequested = search.includes('mode=voice');
  if (!voiceRequested) {
    await expect(page.locator('[data-filter="shown"]')).toHaveCount(0);
    await expect(page.locator('[data-flow-state="result"]')).toHaveCount(0);
    return;
  }
  await expect(page.locator('[data-filter="shown"]')).toBeVisible({ timeout: 20_000 });
  await expect(page.locator('.filter-banner p')).toHaveText('आवाज तपासता येत नाही. स्पर्शाने निवडायला मदत करा.');
  const waitMs = search.includes('testTiming=1') ? 3_000 : 5_000;
  const started = Date.now();
  let ready = false;
  let advanced = false;
  while (Date.now() - started < waitMs) {
    if ((await page.getByText('आता खूण करा', { exact: true }).count()) > 0) ready = true;
    const state = await page.locator('.run').first().getAttribute('data-flow-state');
    if (state === 'possible' || state === 'readback' || state === 'confirm' || state === 'result') advanced = true;
    await page.waitForTimeout(200);
  }
  expect(ready).toBe(false);
  expect(advanced).toBe(false);
  expect(await confirmedCount(page)).toBe(0);
  const assist = page.getByRole('button', { name: 'स्पर्श वापरा', exact: true }).first();
  const stop = page.getByRole('button', { name: 'थांबा', exact: true }).first();
  await expect(assist).toBeEnabled();
  await expect(stop).toBeEnabled();
  await assist.click();
  await expect(page.locator('[data-response-mode="touch"]')).toBeVisible({ timeout: 10_000 });
  await stop.click();
  await expect(page.getByRole('button', { name: 'आवाजाने सगळं विचारा — सुरू करा', exact: true })).toBeVisible();
  expect(await confirmedCount(page)).toBe(0);
}

test.beforeEach(async ({ page }) => {
  await page.route('**/models/yamnet/**', (route) => route.fulfill({ status: 500, body: 'unavailable' }));
});

for (const search of faultUrls) {
  test(`required YAMNet fault holds for ${search || '(no query)'}`, async ({ page }) => {
    test.setTimeout(60_000);
    await expectFaultHolds(page, search);
  });
}

test('required YAMNet fault holds for ?testTiming=1&mode=voice with personal enrollment on', async ({ page }) => {
  test.setTimeout(70_000);
  await page.goto('/?testTiming=1&mode=voice');
  const row = enrollmentRow(enroll);
  await page.evaluate(async (record) => {
    await new Promise<void>((resolve, reject) => {
      const open = indexedDB.open('nivad');
      open.onerror = () => reject(open.error);
      open.onsuccess = () => {
        const db = open.result;
        const tx = db.transaction(['settings', 'enrollment'], 'readwrite');
        const settings = tx.objectStore('settings');
        const get = settings.get('settings');
        get.onerror = () => reject(get.error);
        get.onsuccess = () => {
          const saved = (get.result ?? { id: 'settings' }) as Record<string, unknown>;
          saved.id = 'settings';
          saved.personalCheckEnabled = true;
          saved.yamnetEnabled = true;
          settings.put(saved);
          tx.objectStore('enrollment').put(record);
        };
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      };
    });
  }, row);
  await page.reload();
  await expectFaultHolds(page, '?testTiming=1&mode=voice');
});

test('saved YAMNet off keeps level-only admission on ?testTiming=1&mode=voice', async ({ page }) => {
  test.setTimeout(45_000);
  await page.goto('/?testTiming=1&mode=voice');
  await disableSavedYamnet(page);
  await page.reload();
  await page.getByRole('button', { name: 'माझ्या गरजा', exact: true }).click();
  await expect(page.locator('[data-input-mode="disabled"]')).toBeVisible({ timeout: 10_000 });
  await expect(page.locator('[data-filter="shown"]')).toHaveCount(0);
  await expect(page.locator('.readback-line')).toHaveText('काठी… बरोबर?', { timeout: 15_000 });
  await expect(page.locator('[data-flow-state="result"]')).toHaveCount(0);
});

test('lab and micdebug URLs do not confirm a bedside choice', async ({ page }) => {
  for (const url of ['/?lab=1', '/?micdebug=1', '/?testTiming=1&mode=voice&lab=1']) {
    await page.goto(url);
    await page.waitForTimeout(1_000);
    await expect(page.locator('.readback-line')).toHaveCount(0);
    await expect(page.locator('[data-flow-state="confirm"]')).toHaveCount(0);
    expect(await confirmedCount(page)).toBe(0);
  }
});
