import { expect, test } from '@playwright/test';
import { startVoice } from './voice';

test('two bursts confirm the item in voice mode @haha', async ({ page }) => {
  await startVoice(page);
  await page.getByRole('button', { name: 'वापरायची वस्तू' }).click();
  await expect(page.locator('[data-layer="confirmed"]')).toBeVisible({ timeout: 12_000 });
  await expect(page.locator('.result-line')).toHaveText('आबांनी हे निवडलं');
  await expect(page.locator('.run-copy .stage-label')).toHaveText('काठी');
});
