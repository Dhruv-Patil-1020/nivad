import { expect, test } from './fixture';
import { startTouch } from './touch';

test('the bedside scan does not offer तातडीचं and does not log a call bell', async ({ page }) => {
  await startTouch(page);
  await expect(page.getByRole('button', { name: 'माझी माणसं', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'तातडीचं', exact: true })).toHaveCount(0);
  await expect(page.locator('[data-call-bell="active"]')).toHaveCount(0);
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
