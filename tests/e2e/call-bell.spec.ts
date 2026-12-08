import { expect, test } from './fixture';
import { startTouch } from './touch';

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

test('a short tap on तातडीचं asks the caregiver, and हो rings the bell', async ({ page }) => {
  test.setTimeout(40_000);
  await startTouch(page);
  const bell = page.getByRole('button', { name: 'तातडीचं', exact: true });
  await expect(bell).toBeVisible();
  await bell.click();
  await expect(page.locator('[data-call-bell="active"]')).toHaveCount(0);
  await expect(page.locator('[data-flow-state="confirm"]')).toBeVisible({ timeout: 10_000 });
  await expect(page.locator('.readback-line')).toContainText('तातडीचं');
  expect((await selectionRows(page)).filter((row) => row.outcome === 'call-bell' || row.outcome === 'confirmed')).toHaveLength(0);
  await page.getByRole('button', { name: 'हो' }).click();
  await expect(page.locator('[data-call-bell="active"]')).toBeVisible({ timeout: 5_000 });
  const rows = (await selectionRows(page)).filter((row) => row.outcome === 'call-bell');
  expect(rows).toHaveLength(1);
  expect(rows[0]?.method).toBe('caregiver');
  expect((await selectionRows(page)).filter((row) => row.outcome === 'confirmed')).toHaveLength(0);
});

test('holding तातडीचं for 800 ms rings the bell without a confirm step', async ({ page }) => {
  test.setTimeout(40_000);
  await startTouch(page);
  const bell = page.getByRole('button', { name: 'तातडीचं', exact: true });
  await expect(bell).toBeVisible();
  const box = await bell.boundingBox();
  if (!box) throw new Error('call bell has no box');
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(1_000);
  await page.mouse.up();
  await expect(page.locator('[data-call-bell="active"]')).toBeVisible({ timeout: 5_000 });
  await expect(page.locator('[data-flow-state="confirm"]')).toHaveCount(0);
  const rows = (await selectionRows(page)).filter((row) => row.outcome === 'call-bell');
  expect(rows).toHaveLength(1);
  expect(rows[0]?.method).toBe('touch');
});
