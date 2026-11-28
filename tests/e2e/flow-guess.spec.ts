import { expect, test } from '@playwright/test';
import { expectNoMicrophone, watchMicrophone } from './touch';

test('direct guess opens read-back for the chosen item', async ({ page }) => {
  await watchMicrophone(page);
  await page.goto('/?testTiming=1&mode=touch');
  await page.getByRole('button', { name: 'थेट विचारा' }).click();
  await page.getByRole('button', { name: 'काठी' }).click();
  await expect(page.locator('.readback-line')).toHaveText('काठी… बरोबर?');
  await expect(page.locator('[data-flow-state="confirm"]')).toBeVisible();
  await expectNoMicrophone(page);
});
