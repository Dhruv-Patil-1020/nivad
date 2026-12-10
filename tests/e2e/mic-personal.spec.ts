import path from 'node:path';
import { expect, test } from './fixture';
import { seedQuietFloor } from './voice';
import { embeddingOf, enrollmentRow, readWav16k } from './sliceEmbed';

/**
 * Five distinct Lekha TTS takes of हा (different pitch commands) are enrolled.
 * The match project plays heldout-ha.wav, a sixth Lekha हा that is not in those five.
 * The mismatch project plays macOS Bad News TTS of an English sentence, a different speaker.
 * These are synthetic TTS fixtures, not human recordings and not item_stick.mp3.
 */
const enroll = [1, 2, 3, 4, 5].map((index) =>
  embeddingOf(readWav16k(path.resolve(`tests/fixtures/audio/enroll-ha-${index}.wav`))),
);

async function enablePersonal(page: import('@playwright/test').Page): Promise<void> {
  await page.evaluate(async () => {
    await new Promise<void>((resolve, reject) => {
      const open = indexedDB.open('nivad');
      open.onerror = () => reject(open.error);
      open.onsuccess = () => {
        const db = open.result;
        const tx = db.transaction('settings', 'readwrite');
        const store = tx.objectStore('settings');
        const get = store.get('settings');
        get.onerror = () => reject(get.error);
        get.onsuccess = () => {
          const row = (get.result ?? { id: 'settings' }) as Record<string, unknown>;
          row.id = 'settings';
          row.personalCheckEnabled = true;
          store.put(row);
        };
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      };
    });
  });
}

async function seedTakes(page: import('@playwright/test').Page): Promise<void> {
  const row = enrollmentRow(enroll);
  await page.evaluate(async (record) => {
    await new Promise<void>((resolve, reject) => {
      const open = indexedDB.open('nivad');
      open.onerror = () => reject(open.error);
      open.onsuccess = () => {
        const db = open.result;
        const tx = db.transaction('enrollment', 'readwrite');
        tx.objectStore('enrollment').put(record);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      };
    });
  }, row);
}

async function personalNumbers(page: import('@playwright/test').Page): Promise<{ score: number; threshold: number }> {
  const line = await page.locator('[data-judge-personal="true"]').innerText();
  const match = line.match(/(\d+\.\d+)\s*\/\s*(\d+\.\d+)/);
  expect(match, line).not.toBeNull();
  return { score: Number(match?.[1]), threshold: Number(match?.[2]) };
}

test('a held-out matched हा passes the personal check and still needs हो @personal-match', async ({ page }) => {
  test.setTimeout(45_000);
  await page.goto('/?testTiming=1&mode=voice&cascade=1&audioDebug=1');
  // Chrome noise suppression can flatten this short synthetic हा. The floor
  // is seeded off, then a reload so Home primes the mic with that row.
  // Enrollment is read when Communicate mounts.
  await seedQuietFloor(page);
  await expect(page.locator('[data-yamnet="ready"]')).toBeVisible({ timeout: 25_000 });
  await seedTakes(page);
  await enablePersonal(page);
  await page.reload();
  await expect(page.locator('[data-yamnet="ready"]')).toBeVisible({ timeout: 25_000 });
  await page.getByRole('button', { name: 'माझ्या गरजा', exact: true }).click();
  await expect(page.locator('[data-judge-accept="true"]')).toBeVisible({ timeout: 12_000 });
  await expect(page.getByTestId('judge-verdict')).toHaveText('हा: खूण केली');
  const personal = await personalNumbers(page);
  expect(personal.score).toBeGreaterThanOrEqual(personal.threshold);
  await expect(page.locator('.readback-line')).toHaveText('काठी… बरोबर?', { timeout: 8_000 });
  await expect(page.locator('[data-flow-state="result"]')).toHaveCount(0);
  await page.getByRole('button', { name: 'हो' }).click();
  await expect(page.locator('[data-flow-state="result"]')).toBeVisible({ timeout: 8_000 });
});

test('faulted YAMNet blocks a matching personal हा and never opens confirm @personal-match', async ({ page }) => {
  test.setTimeout(45_000);
  await page.route('**/models/yamnet/**', (route) => route.fulfill({ status: 500, body: 'unavailable' }));
  await page.goto('/?testTiming=1&mode=voice&cascade=1&audioDebug=1');
  await seedQuietFloor(page);
  await seedTakes(page);
  await enablePersonal(page);
  await page.reload();
  await expect(page.locator('[data-yamnet="unavailable"]')).toBeVisible({ timeout: 20_000 });
  await page.getByRole('button', { name: 'माझ्या गरजा', exact: true }).click();
  await expect(page.locator('[data-filter="shown"]')).toBeVisible({ timeout: 15_000 });
  await expect(page.locator('.filter-banner p')).toHaveText('आवाज तपासता येत नाही. स्पर्शाने निवडायला मदत करा.');
  await expect(page.getByText('आता खूण करा', { exact: true })).toHaveCount(0);
  await page.waitForTimeout(4_000);
  await expect(page.locator('[data-judge-accept="true"]')).toHaveCount(0);
  await expect(page.locator('[data-flow-state="confirm"]')).toHaveCount(0);
  await expect(page.locator('[data-flow-state="readback"]')).toHaveCount(0);
  await expect(page.locator('[data-flow-state="result"]')).toHaveCount(0);
});

test('a different speaker is refused by the personal check @personal-mismatch', async ({ page }) => {
  // Noise suppression is off so the browser does not squash this other speaker into the enrolled हा.
  test.setTimeout(45_000);
  await page.goto('/?testTiming=1&mode=voice&cascade=1&audioDebug=1');
  await seedQuietFloor(page);
  await expect(page.locator('[data-yamnet="ready"]')).toBeVisible({ timeout: 25_000 });
  await seedTakes(page);
  await enablePersonal(page);
  await page.reload();
  await expect(page.locator('[data-yamnet="ready"]')).toBeVisible({ timeout: 25_000 });
  await page.getByRole('button', { name: 'माझ्या गरजा', exact: true }).click();
  await expect(page.getByTestId('judge-verdict')).toHaveText('दुसरा हा: नाकारलं', { timeout: 12_000 });
  await expect(page.locator('[data-judge-accept="false"]')).toBeVisible();
  const personal = await personalNumbers(page);
  expect(personal.score).toBeLessThan(personal.threshold);
  await page.waitForTimeout(2_000);
  await expect(page.locator('[data-flow-state="confirm"]')).toHaveCount(0);
  await expect(page.locator('[data-flow-state="result"]')).toHaveCount(0);
});
