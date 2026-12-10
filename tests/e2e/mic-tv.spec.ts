import { expect, test } from './fixture';
import { disableSavedYamnet, seedQuietFloor } from './voice';

async function confirmedRows(page: import('@playwright/test').Page): Promise<number> {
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
        get.onsuccess = () => resolve((get.result as Array<{ outcome?: string }>) ?? []);
      };
    });
    return rows.filter((row) => row.outcome === 'confirmed').length;
  });
}

async function openBabble(page: import('@playwright/test').Page, suppression: 'off' | 'default'): Promise<void> {
  await page.goto('/?testTiming=1&mode=voice');
  await expect(page.getByRole('button', { name: 'सगळं विचारा — सुरू करा' })).toBeVisible();
  await disableSavedYamnet(page);
  if (suppression === 'off') {
    await seedQuietFloor(page);
    await page.reload();
    await expect(page.locator('[data-noise-suppression="off"]')).toBeVisible();
  } else {
    await expect(page.locator('[data-noise-suppression="on"]')).toBeVisible();
  }
  await page.getByRole('button', { name: 'सगळं विचारा — सुरू करा' }).click();
}

// Chrome's noise suppressor gates this file into silence and short peaks.
// The seeded row turns suppression off so the detector hears the waveform.
test('continuous babble shows the noise line @tv', async ({ page }) => {
  test.setTimeout(30_000);
  await openBabble(page, 'off');
  await expect(page.locator('[data-noise="room"]')).toHaveText('आजूबाजूला आवाज आहे', { timeout: 10_000 });
});

async function watchBabble(page: import('@playwright/test').Page, ms: number): Promise<string[]> {
  const seen = new Set<string>();
  const started = Date.now();
  while (Date.now() - started < ms) {
    const state = await page.locator('.run').first().getAttribute('data-flow-state');
    if (state) seen.add(state);
    await expect(page.locator('[data-flow-state="confirm"]')).toHaveCount(0);
    await expect(page.locator('[data-flow-state="result"]')).toHaveCount(0);
    await page.waitForTimeout(400);
  }
  return [...seen];
}

test('continuous babble never confirms a choice @tv', async ({ page }) => {
  test.setTimeout(40_000);
  await openBabble(page, 'off');
  const seen = await watchBabble(page, 20_000);
  expect(seen.length).toBeGreaterThan(1);
  expect(await confirmedRows(page)).toBe(0);
});

test('continuous babble does not ring the voice call bell @tv', async ({ page }) => {
  test.setTimeout(40_000);
  await page.goto('/?testTiming=1&mode=voice&cascade=1');
  await seedQuietFloor(page);
  await page.reload();
  await page.getByRole('button', { name: 'सगळं विचारा — सुरू करा' }).click();
  await expect(page.getByRole('button', { name: 'माझी माणसं', exact: true })).toBeVisible({ timeout: 15_000 });
  await expect(page.getByRole('button', { name: 'तातडीचं', exact: true })).toHaveCount(0);
  const started = Date.now();
  while (Date.now() - started < 6_000) {
    await expect(page.locator('[data-call-bell="active"]')).toHaveCount(0);
    await page.waitForTimeout(400);
  }
  const bells = await page.evaluate(async () => {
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
        get.onsuccess = () => resolve((get.result as Array<{ outcome?: string }>) ?? []);
      };
    });
    return rows.filter((row) => row.outcome === 'call-bell').length;
  });
  expect(bells).toBe(0);
});

test('default noise suppression does not commit a choice under babble @tv', async ({ page }) => {
  test.setTimeout(40_000);
  await openBabble(page, 'default');
  const seen = await watchBabble(page, 20_000);
  expect(seen.length).toBeGreaterThan(1);
  expect(await confirmedRows(page)).toBe(0);
});
