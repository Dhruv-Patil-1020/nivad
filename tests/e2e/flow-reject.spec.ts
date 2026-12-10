import { expect, test } from './fixture';
import { expectNoMicrophone, openOffered, startTouch } from './touch';

test('नाही returns to the next item and logs a rejection', async ({ page }) => {
  await startTouch(page);
  await openOffered(page, 'माझ्या गरजा');
  await page.getByRole('button', { name: 'काठी' }).click();
  await page.getByRole('button', { name: 'नाही — पुन्हा विचारूया', exact: true }).click();
  await expect(page.getByRole('button', { name: 'चष्मा' })).toBeVisible();
  await page.getByRole('button', { name: 'थांबा' }).click();
  await page.getByRole('button', { name: 'इतिहास' }).click();
  await expect(page.locator('[data-outcome="rejected"]')).toHaveCount(1);
  await expect(page.locator('[data-outcome="rejected"]')).toContainText('काठी');
  await expect(page.locator('[data-outcome="confirmed"]')).toHaveCount(0);
  await expectNoMicrophone(page);
});
