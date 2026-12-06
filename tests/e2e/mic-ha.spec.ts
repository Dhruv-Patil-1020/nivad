import { expect, test } from './fixture';

test('voice burst during the item window reaches read-back @ha', async ({ page }) => {
  await page.goto('/?testTiming=1&mode=voice');
  await page.getByRole('button', { name: 'गरजा', exact: true }).click();
  await expect(page.locator('[data-flow-state="possible"]')).toBeVisible({ timeout: 8_000 });
  await expect(page.locator('[data-layer="selection"]')).toBeVisible();
  await expect(page.getByRole('meter', { name: 'आवाजाची पातळी' })).toBeVisible();
  await expect(page.locator('.readback-line')).toHaveText('काठी… बरोबर?', { timeout: 8_000 });
});
