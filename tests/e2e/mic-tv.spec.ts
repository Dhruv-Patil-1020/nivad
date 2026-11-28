import { expect, test } from '@playwright/test';
import { seedQuietFloor } from './voice';

// Chrome's noise suppressor gates this file into silence and short peaks.
// The seeded row turns suppression off so the detector hears the waveform.
test('continuous babble shows noise and never confirms @tv', async ({ page }) => {
  test.setTimeout(30_000);
  await page.goto('/?testTiming=1&mode=voice');
  await expect(page.getByRole('button', { name: 'काय हवंय? — सुरू करा' })).toBeVisible();
  await seedQuietFloor(page);
  await page.reload();
  await expect(page.locator('[data-noise-suppression="off"]')).toBeVisible();
  await page.getByRole('button', { name: 'काय हवंय? — सुरू करा' }).click();
  await expect(page.getByText('आजूबाजूला आवाज आहे')).toBeVisible({ timeout: 10_000 });
  await page.waitForTimeout(2_000);
  await expect(page.locator('[data-flow-state="result"]')).toHaveCount(0);
  await expect(page.locator('[data-flow-state="confirm"]')).toHaveCount(0);
});
