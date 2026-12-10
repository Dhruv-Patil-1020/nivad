import { expect, test } from './fixture';
import { seedQuietFloor } from './voice';

/**
 * heldout-ha.wav is macOS Lekha TTS of हा at one pitch. It is a synthetic
 * speech stand-in, not a validated human recording, and not item_stick.mp3.
 * music-distractor.wav is a synthesized major-scale melody, a different file.
 */

test('the default home leaves YAMNet idle until voice mode is chosen @yamnet-accept', async ({ page }) => {
  test.setTimeout(45_000);
  await page.goto('/');
  await expect(page.locator('[data-yamnet="ready"]')).toHaveCount(0);
  await page.getByRole('button', { name: 'आवाजाने निवड', exact: true }).click();
  await expect(page.locator('[data-yamnet="ready"]')).toBeVisible({ timeout: 25_000 });
});

test('a synthetic हा reaches read-back through live YAMNet and still needs हो @yamnet-accept', async ({ page }) => {
  test.setTimeout(45_000);
  await page.goto('/?testTiming=1&mode=voice&cascade=1&audioDebug=1');
  await expect(page.locator('[data-yamnet="ready"]')).toBeVisible({ timeout: 25_000 });
  await page.getByRole('button', { name: 'माझ्या गरजा', exact: true }).click();
  await expect(page.locator('[data-yamnet-status="ready"]')).toBeVisible({ timeout: 12_000 });
  await expect(page.locator('[data-judge-accept="true"]')).toBeVisible({ timeout: 12_000 });
  await expect(page.getByTestId('judge-verdict')).toHaveText('हा: खूण केली');
  const yamnet = await page.locator('[data-judge-yamnet="true"]').innerText();
  const score = yamnet.match(/(\d+\.\d{2})/);
  expect(score, yamnet).not.toBeNull();
  expect(Number(score?.[1])).toBeGreaterThan(0);
  expect(yamnet).toMatch(/[A-Za-z]{3,}/);
  expect(yamnet).not.toContain('उपलब्ध नाही');
  await expect(page.locator('.readback-line')).toHaveText('काठी… बरोबर?', { timeout: 8_000 });
  await expect(page.locator('[data-flow-state="confirm"]')).toBeVisible();
  await expect(page.locator('[data-flow-state="result"]')).toHaveCount(0);
  await page.getByRole('button', { name: 'हो' }).click();
  await expect(page.locator('[data-flow-state="result"]')).toBeVisible({ timeout: 8_000 });
  await expect(page.locator('[data-result="choice"]')).toHaveText('निवड नोंदवली');
  await expect(page.locator('[data-result="affirmed"]')).toHaveText('घरच्यांनी निवडीची खात्री केली');
});

test('a melody distractor is rejected by YAMNet and nothing is confirmed @yamnet-reject', async ({ page }) => {
  test.setTimeout(45_000);
  await page.goto('/?testTiming=1&mode=voice&cascade=1&audioDebug=1');
  await seedQuietFloor(page);
  await page.reload();
  await expect(page.locator('[data-yamnet="ready"]')).toBeVisible({ timeout: 25_000 });
  await page.getByRole('button', { name: 'माझ्या गरजा', exact: true }).click();
  await expect(page.locator('[data-yamnet-status="ready"]')).toBeVisible({ timeout: 12_000 });
  await expect(page.locator('[data-judge-accept="false"]')).toBeVisible({ timeout: 12_000 });
  const yamnet = await page.locator('[data-judge-yamnet="true"]').innerText();
  const score = yamnet.match(/(\d+\.\d{2})/);
  expect(score, yamnet).not.toBeNull();
  expect(Number(score?.[1])).toBeGreaterThan(0);
  expect(yamnet).toMatch(/Music|Television|Cough|Clapping/);
  const verdict = (await page.getByTestId('judge-verdict').innerText()).trim();
  expect(['खोकला: नाकारलं', 'टीव्ही/संगीत: नाकारलं', 'दुसरा आवाज: नाकारलं']).toContain(verdict);
  await page.waitForTimeout(2_000);
  await expect(page.locator('[data-flow-state="confirm"]')).toHaveCount(0);
  await expect(page.locator('[data-flow-state="result"]')).toHaveCount(0);
});
