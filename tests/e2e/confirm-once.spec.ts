import type { Page } from '@playwright/test';
import { expect, test } from './fixture';
import { openOffered, startTouch } from './touch';

async function countOutcome(page: Page, store: 'selections' | 'traces'): Promise<number> {
  return page.evaluate(async (storeName) => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('nivad');
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    try {
      const rows = await new Promise<Array<{ outcome?: string }>>((resolve, reject) => {
        const request = db.transaction(storeName, 'readonly').objectStore(storeName).getAll();
        request.onsuccess = () => resolve(request.result as Array<{ outcome?: string }>);
        request.onerror = () => reject(request.error);
      });
      return rows.filter((row) => row.outcome === 'confirmed').length;
    } finally {
      db.close();
    }
  }, store);
}

async function confirmKathi(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'सगळं विचारा — सुरू करा' }).click();
  await openOffered(page, 'माझ्या गरजा');
  await page.getByRole('button', { name: 'काठी' }).click();
  await expect(page.locator('[data-flow-state="confirm"]')).toBeVisible();
  await page.getByRole('button', { name: 'हो' }).click();
  await expect(page.locator('[data-flow-state="result"]')).toBeVisible();
}

test('a rapid second हो stores one confirmed row', async ({ page }) => {
  await startTouch(page);
  await openOffered(page, 'माझ्या गरजा');
  await page.getByRole('button', { name: 'काठी' }).click();
  await expect(page.locator('[data-flow-state="confirm"]')).toBeVisible();
  await page.locator('.run-yes').evaluate((button) => {
    const press = () => {
      button.dispatchEvent(
        new PointerEvent('pointerdown', {
          bubbles: true,
          cancelable: true,
          pointerId: 1,
          pointerType: 'mouse',
          isPrimary: true,
          button: 0,
        }),
      );
      button.dispatchEvent(
        new PointerEvent('pointerup', {
          bubbles: true,
          cancelable: true,
          pointerId: 1,
          pointerType: 'mouse',
          isPrimary: true,
          button: 0,
        }),
      );
    };
    press();
    press();
  });
  await expect(page.locator('[data-flow-state="result"]')).toBeVisible();
  await expect
    .poll(() =>
      page.evaluate(async () => {
        const db = await new Promise<IDBDatabase>((resolve, reject) => {
          const request = indexedDB.open('nivad');
          request.onsuccess = () => resolve(request.result);
          request.onerror = () => reject(request.error);
        });
        const rows = await new Promise<Array<{ outcome?: string }>>((resolve, reject) => {
          const request = db.transaction('selections', 'readonly').objectStore('selections').getAll();
          request.onsuccess = () => resolve(request.result as Array<{ outcome?: string }>);
          request.onerror = () => reject(request.error);
        });
        db.close();
        return rows.filter((row) => row.outcome === 'confirmed').length;
      }),
    )
    .toBe(1);

  await page.getByRole('button', { name: 'झालं' }).click();
  await page.getByRole('button', { name: 'सेटिंग्ज' }).click();
  await expect(page.getByTestId('trace-summary')).toContainText('पूर्ण 1');
  await page.reload();
  await page.getByRole('button', { name: 'सेटिंग्ज' }).click();
  await expect(page.getByTestId('trace-summary')).toContainText('पूर्ण 1');
});

test('confirming काठी again after reload stores a second history row and a second trace', async ({ page }) => {
  test.setTimeout(90_000);
  await startTouch(page);
  await openOffered(page, 'माझ्या गरजा');
  await page.getByRole('button', { name: 'काठी' }).click();
  await expect(page.locator('[data-flow-state="confirm"]')).toBeVisible();
  await page.getByRole('button', { name: 'हो' }).click();
  await expect(page.locator('[data-flow-state="result"]')).toBeVisible();
  await expect.poll(() => countOutcome(page, 'selections')).toBe(1);
  await expect.poll(() => countOutcome(page, 'traces')).toBe(1);

  await page.reload();
  await expect(page.getByRole('heading', { name: 'निवड' })).toBeVisible();
  await confirmKathi(page);
  await expect.poll(() => countOutcome(page, 'selections')).toBe(2);
  await expect.poll(() => countOutcome(page, 'traces')).toBe(2);
});
