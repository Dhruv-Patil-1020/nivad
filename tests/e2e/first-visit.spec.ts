import { expect, test } from './fixture';
import { watchMicrophone } from './touch';

test('a first visit with no stored choice starts in partner-assisted mode without the microphone', async ({ page }) => {
  await watchMicrophone(page);
  await page.goto('/');
  await expect(page.locator('.home-mode')).toContainText('मदतीने निवड');
  await expect(page.getByRole('heading', { name: 'चला, बोलूया.' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'आवाज पुन्हा वापरा' })).toHaveCount(0);
  await page.getByRole('button', { name: 'सगळं विचारा — सुरू करा' }).click();
  await expect(page.locator('[data-access="partner"]')).toBeVisible({ timeout: 10_000 });
  expect(await page.evaluate(() => Boolean((window as unknown as { __nivadMic?: boolean }).__nivadMic))).toBe(false);
});
