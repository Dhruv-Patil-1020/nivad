import { expect, test } from './fixture';
import { watchMicrophone } from './touch';

test('a first visit with no stored choice and no query starts in voice mode', async ({ page }) => {
  await watchMicrophone(page);
  await page.goto('/');
  await expect(page.locator('.home-mode')).toContainText('आवाजाने निवड');
  await expect(page.getByRole('button', { name: 'आवाज पुन्हा वापरा' })).toHaveCount(0);
  await page.getByRole('button', { name: 'सगळं विचारा — सुरू करा' }).click();
  await expect(page.locator('[data-flow-state^="scan"]').first()).toBeVisible({ timeout: 10_000 });
  expect(await page.evaluate(() => Boolean((window as unknown as { __nivadMic?: boolean }).__nivadMic))).toBe(true);
});
