import { expect, test } from './fixture';

test('an empty audio track list hides ready, blocks admission, and keeps assisted touch and stop', async ({ page }) => {
  await page.addInitScript(() => {
    MediaStream.prototype.getAudioTracks = () => [];
  });
  await page.goto('/?testTiming=1&cascade=1&mode=voice');
  await page.getByRole('button', { name: 'माझ्या गरजा', exact: true }).click();
  await expect(page.locator('[data-flow-state="scan.listening"]')).toBeVisible({ timeout: 12_000 });
  await page.waitForTimeout(1_200);
  await expect(page.getByText('आता खूण करा', { exact: true })).toHaveCount(0);
  await expect(page.locator('[data-flow-state="confirm"]')).toHaveCount(0);
  await expect(page.locator('[data-flow-state="readback"]')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'स्पर्शाने निवडायला मदत करा', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'थांबा', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'थांबा', exact: true }).click();
  await expect(page.getByRole('button', { name: 'आवाजाने सगळं विचारा — सुरू करा', exact: true })).toBeVisible();
});
