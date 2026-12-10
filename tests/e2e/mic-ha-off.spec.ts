import { expect, test } from './fixture';

/**
 * The microphone file repeats the synthetic harmonic हा stand-in every second.
 * Turning YAMNet off in Settings must still let one of those short bursts reach
 * caregiver confirmation. The stand-in is not a human recording.
 */
test('turning YAMNet off in Settings still reaches caregiver confirmation @ha-off', async ({ page }) => {
  test.setTimeout(45_000);
  await page.goto('/');
  const mode = page.getByRole('button', { name: 'आवाजाने निवड' });
  await mode.click();
  await expect(mode).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'सेटिंग्ज' }).click();
  const toggle = page.getByRole('switch', { name: 'खोकला आणि टीव्ही वेगळे करा' });
  await expect(toggle).toBeChecked();
  await toggle.click({ force: true });
  await expect(toggle).not.toBeChecked();
  await page.getByRole('button', { name: 'मागे', exact: true }).click();
  await page.goto('/?testTiming=1&mode=voice&cascade=1');
  await page.getByRole('button', { name: 'माझ्या गरजा', exact: true }).click();
  await expect(page.locator('[data-input-mode="disabled"]')).toBeVisible({ timeout: 10_000 });
  await expect(page.locator('.readback-line')).toHaveText('काठी… बरोबर?', { timeout: 15_000 });
  await expect(page.locator('[data-flow-state="result"]')).toHaveCount(0);
  await page.getByRole('button', { name: 'हो' }).click();
  await expect(page.locator('[data-flow-state="result"]')).toBeVisible({ timeout: 8_000 });
  await expect(page.locator('[data-result="choice"]')).toHaveText('निवड नोंदवली');
  await expect(page.locator('[data-result="affirmed"]')).toHaveText('घरच्यांनी निवडीची खात्री केली');
});
