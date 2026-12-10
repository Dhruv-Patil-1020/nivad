import { expect, test } from './fixture';
import { seedQuietFloor } from './voice';

// music-distractor.wav is a synthesized melody, not the हा stand-in and not item_stick.mp3.
test('a distractor burst is classified and refused, and nothing is confirmed @reject', async ({ page }) => {
  test.setTimeout(45_000);
  await page.goto('/?testTiming=1&mode=voice&cascade=1&audioDebug=1');
  await seedQuietFloor(page);
  await page.reload();
  await expect(page.locator('[data-yamnet="ready"]')).toBeVisible({ timeout: 25_000 });
  await page.getByRole('button', { name: 'माझ्या गरजा', exact: true }).click();
  await expect(page.locator('[data-yamnet-status="ready"]')).toBeVisible({ timeout: 12_000 });
  await expect(page.locator('[data-judge-accept="false"]')).toBeVisible({ timeout: 12_000 });
  const verdict = await page.locator('[data-testid="judge-verdict"]').innerText();
  expect(['खोकला: नाकारलं', 'टीव्ही/संगीत: नाकारलं', 'दुसरा आवाज: नाकारलं']).toContain(verdict.trim());
  await page.waitForTimeout(2_000);
  await expect(page.locator('[data-flow-state="confirm"]')).toHaveCount(0);
  await expect(page.locator('[data-flow-state="result"]')).toHaveCount(0);
});
