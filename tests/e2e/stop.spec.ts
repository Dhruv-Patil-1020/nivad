import { expect, test } from '@playwright/test';
import { startTouch } from './touch';

async function stoppedAtHome(page: import('@playwright/test').Page): Promise<void> {
  await page.getByRole('button', { name: 'थांबा' }).click();
  await expect(page.getByRole('button', { name: 'काय हवंय? — सुरू करा' })).toBeVisible();
  await expect(page.locator('[data-audio-state="playing"]')).toHaveCount(0);
}

test('थांबा during speaking returns home', async ({ page }) => {
  await startTouch(page);
  await expect(page.locator('[data-flow-state="prompt"], [data-flow-state="scan.speaking"]').first()).toBeVisible();
  await stoppedAtHome(page);
});

test('थांबा during listening returns home', async ({ page }) => {
  await startTouch(page);
  await expect(page.locator('[data-flow-state="scan.listening"]')).toBeVisible();
  await stoppedAtHome(page);
});

test('थांबा during confirm returns home', async ({ page }) => {
  await startTouch(page);
  await page.getByRole('button', { name: 'वापरायची वस्तू' }).click();
  await page.getByRole('button', { name: 'काठी' }).click();
  await expect(page.locator('[data-flow-state="confirm"]')).toBeVisible();
  await stoppedAtHome(page);
});
