import { expect, test } from '@playwright/test';
import { startVoice } from './voice';

test('voice burst during the item window reaches read-back @ha', async ({ page }) => {
  await startVoice(page);
  await page.getByRole('button', { name: 'वापरायची वस्तू' }).click();
  await expect(page.locator('[data-flow-state="possible"]')).toBeVisible({ timeout: 8_000 });
  await expect(page.locator('[data-layer="selection"]')).toBeVisible();
  await expect(page.getByRole('meter', { name: 'आवाजाची पातळी' })).toBeVisible();
  await expect(page.locator('.readback-line')).toHaveText('काठी… बरोबर?', { timeout: 8_000 });
});
