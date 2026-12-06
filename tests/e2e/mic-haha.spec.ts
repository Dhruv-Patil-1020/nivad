import { expect, test } from './fixture';
import { startVoice } from './voice';

test('two bursts stay on confirm until caregiver हो @haha', async ({ page }) => {
  await startVoice(page);
  await page.getByRole('button', { name: 'वापरायची वस्तू' }).click();
  await expect(page.locator('[data-flow-state="confirm"]')).toBeVisible({ timeout: 12_000 });
  await expect(page.locator('[data-ignored-ha]')).toContainText('दुसरा हा: नाकारलं', { timeout: 8_000 });
  await expect(page.locator('[data-flow-state="confirm"]')).toBeVisible();
  await expect(page.locator('[data-flow-state="result"]')).toHaveCount(0);
  await page.getByRole('button', { name: 'हो' }).click();
  await expect(page.locator('[data-layer="confirmed"]')).toBeVisible({ timeout: 8_000 });
  await expect(page.locator('.result-line')).toHaveText('आबांनी हे निवडलं');
  await expect(page.locator('.run-copy .stage-label')).toHaveText('काठी');
});
