import { expect, test } from './fixture';
import { expectNoSeriousAxe } from './axe';
import { seedQuietFloor } from './voice';

async function selectionRows(page: import('@playwright/test').Page): Promise<Array<{ outcome?: string; method?: string }>> {
  return page.evaluate(async () => {
    const rows = await new Promise<Array<{ outcome?: string; method?: string }>>((resolve, reject) => {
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
        get.onsuccess = () => resolve((get.result as Array<{ outcome?: string; method?: string }>) ?? []);
      };
    });
    return rows;
  });
}

async function visibleHeight(locator: import('@playwright/test').Locator): Promise<number> {
  return locator.evaluate((el) => {
    const rect = el.getBoundingClientRect();
    let top = rect.top;
    let bottom = rect.bottom;
    let node: HTMLElement | null = el as HTMLElement;
    while (node) {
      const style = getComputedStyle(node);
      const clips = style.overflow !== 'visible' || style.overflowY !== 'visible';
      if (clips && style.overflow !== 'visible') {
        const parent = node.getBoundingClientRect();
        top = Math.max(top, parent.top);
        bottom = Math.min(bottom, parent.bottom);
      }
      node = node.parentElement;
    }
    top = Math.max(top, 0);
    bottom = Math.min(bottom, window.innerHeight);
    return bottom - top;
  });
}

async function tabTo(page: import('@playwright/test').Page, name: string, timeout = 20_000): Promise<void> {
  const button = page.getByRole('button', { name, exact: true });
  await expect(button).toBeVisible({ timeout });
  for (let step = 0; step < 16; step += 1) {
    if (await button.evaluate((element) => element === document.activeElement)) return;
    await page.keyboard.press('Tab');
  }
  await expect(button).toBeFocused();
}

test.beforeEach(async ({ page }) => {
  await page.route('**/models/yamnet/**', (route) => route.fulfill({ status: 500, body: 'unavailable' }));
});

test('a failed noise model tells the caregiver and keeps voice from confirming', async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto('/?testTiming=1&mode=voice&cascade=1');
  await page.getByRole('button', { name: 'सगळं विचारा — सुरू करा' }).click();
  await expect(page.locator('[data-filter="shown"]')).toBeVisible({ timeout: 15_000 });
  await expect(page.locator('.filter-banner p')).toHaveText('आवाज तपासता येत नाही. स्पर्शाने निवडायला मदत करा.');
  await page.waitForTimeout(2_000);
  await expect(page.locator('[data-flow-state="confirm"]')).toHaveCount(0);
  await expect(page.locator('[data-flow-state="result"]')).toHaveCount(0);
  expect((await selectionRows(page)).filter((row) => row.outcome === 'confirmed')).toHaveLength(0);

  await page.getByRole('button', { name: 'स्पर्श वापरा' }).first().click();
  await expect(page.locator('[data-filter="shown"]')).toHaveCount(0);
  await expect(page.locator('[data-response-mode="touch"]')).toBeVisible({ timeout: 5_000 });
  await expect(page.getByRole('button', { name: 'माझ्या गरजा', exact: true })).toBeVisible({ timeout: 30_000 });
  await page.getByRole('button', { name: 'माझ्या गरजा', exact: true }).click();
  await expect(page.getByRole('button', { name: 'काठी' })).toBeVisible({ timeout: 15_000 });
  await page.getByRole('button', { name: 'काठी' }).click();
  await expect(page.locator('[data-flow-state="confirm"]')).toBeVisible({ timeout: 15_000 });
  expect((await selectionRows(page)).filter((row) => row.outcome === 'confirmed')).toHaveLength(0);
  await page.getByRole('button', { name: 'हो' }).click();
  await expect(page.locator('[data-flow-state="result"]')).toBeVisible({ timeout: 15_000 });
  await expect(page.locator('[data-result="choice"]')).toHaveText('निवड नोंदवली');
  await expect(page.locator('[data-result="affirmed"]')).toHaveText('घरच्यांनी निवडीची खात्री केली');
  const confirmed = (await selectionRows(page)).filter((row) => row.outcome === 'confirmed');
  expect(confirmed).toHaveLength(1);
  expect(confirmed[0]?.method).toBe('caregiver');
});

test('faulted babble does not ring the call bell, and an 800 ms touch hold still does', async ({ page }) => {
  test.setTimeout(60_000);
  await page.goto('/?testTiming=1&mode=voice&cascade=1');
  await seedQuietFloor(page);
  await page.reload();
  await page.getByRole('button', { name: 'सगळं विचारा — सुरू करा' }).click();
  await expect(page.locator('[data-filter="shown"]')).toBeVisible({ timeout: 15_000 });
  const bell = page.getByRole('button', { name: 'तातडीचं', exact: true });
  await expect(bell).toBeVisible({ timeout: 15_000 });
  await expect(page.locator('[data-flow-state="scan.listening"]')).toBeVisible({ timeout: 10_000 });
  const started = Date.now();
  while (Date.now() - started < 2_200) {
    await expect(page.locator('[data-call-bell="active"]')).toHaveCount(0);
    await page.waitForTimeout(200);
  }
  expect((await selectionRows(page)).filter((row) => row.outcome === 'call-bell')).toHaveLength(0);
  expect((await selectionRows(page)).filter((row) => row.outcome === 'confirmed')).toHaveLength(0);

  await page.goto('/?testTiming=1&mode=voice&cascade=1');
  await page.getByRole('button', { name: 'सगळं विचारा — सुरू करा' }).click();
  await expect(bell).toBeVisible({ timeout: 15_000 });
  const box = await bell.boundingBox();
  if (!box) throw new Error('call bell has no box');
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(1_000);
  await page.mouse.up();
  await expect(page.locator('[data-call-bell="active"]')).toBeVisible({ timeout: 5_000 });
  const bells = (await selectionRows(page)).filter((row) => row.outcome === 'call-bell');
  expect(bells).toHaveLength(1);
  expect(bells[0]?.method).toBe('touch');
  expect((await selectionRows(page)).filter((row) => row.outcome === 'confirmed')).toHaveLength(0);
});

test('the degraded banner stays compact at 320×640 and keyboard touch still confirms', async ({ page }) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('/?testTiming=1&mode=voice&cascade=1');
  await page.getByRole('button', { name: 'सगळं विचारा — सुरू करा' }).click();
  await expect(page.locator('[data-filter="shown"]')).toBeVisible({ timeout: 15_000 });
  const stage = page.locator('.run-stage');
  await expect(stage).toBeVisible();
  expect(await visibleHeight(stage)).toBeGreaterThanOrEqual(120);
  await expectNoSeriousAxe(page);

  await tabTo(page, 'स्पर्श वापरा');
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-filter="shown"]')).toHaveCount(0);
  await expectNoSeriousAxe(page);

  await tabTo(page, 'माझ्या गरजा');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: 'काठी' })).toBeVisible({ timeout: 15_000 });
  await tabTo(page, 'काठी');
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-flow-state="confirm"]')).toBeVisible({ timeout: 15_000 });
  const card = page.locator('.bed-card');
  expect(await visibleHeight(card)).toBeGreaterThanOrEqual(120);
  await tabTo(page, 'हो — बरोबर');
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-flow-state="result"]')).toBeVisible({ timeout: 15_000 });
  await expect(page.locator('[data-result="choice"]')).toHaveText('निवड नोंदवली');
  await expect(page.locator('[data-result="affirmed"]')).toHaveText('घरच्यांनी निवडीची खात्री केली');
});
