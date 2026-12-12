import type { Page } from '@playwright/test';
import { expect, test } from './fixture';

const touchStart = 'स्पर्शाने सगळं विचारा — सुरू करा';
const start = 'मदतीने सगळं विचारा — सुरू करा';
const stop = 'थांबा';
const retry = 'पुन्हा प्रयत्न करा';
const assist = 'स्पर्शाने निवडायला मदत करा';
const audioError = 'आवाज वाजला नाही. स्पर्शाने निवडता येईल.';

async function confirmedCount(page: Page): Promise<number> {
  return page.evaluate(async () => {
    const rows = await new Promise<Array<{ outcome?: string }>>((resolve, reject) => {
      const open = indexedDB.open('nivad');
      open.onerror = () => reject(open.error);
      open.onsuccess = () => {
        const db = open.result;
        if (!db.objectStoreNames.contains('selections')) {
          resolve([]);
          return;
        }
        const get = db.transaction('selections', 'readonly').objectStore('selections').getAll();
        get.onerror = () => reject(get.error);
        get.onsuccess = () => resolve(get.result as Array<{ outcome?: string }>);
      };
    });
    return rows.filter((row) => row.outcome === 'confirmed').length;
  });
}

async function counts(
  page: Page,
): Promise<{ getVoices: number; speak: number; bufferStarts: number; silentUnlocks: number }> {
  return page.evaluate(
    () =>
      (
        window as unknown as {
          auditCounts: { getVoices: number; speak: number; bufferStarts: number; silentUnlocks: number };
        }
      ).auditCounts,
  );
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    const host = window as unknown as {
      auditCounts: { getVoices: number; speak: number; bufferStarts: number; silentUnlocks: number };
    };
    host.auditCounts = { getVoices: 0, speak: 0, bufferStarts: 0, silentUnlocks: 0 };
    const synth = window.speechSynthesis;
    const voices = synth.getVoices.bind(synth);
    synth.getVoices = () => {
      host.auditCounts.getVoices += 1;
      return voices();
    };
    const speak = synth.speak.bind(synth);
    synth.speak = (utterance: SpeechSynthesisUtterance) => {
      host.auditCounts.speak += 1;
      speak(utterance);
    };
    const startNode = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function startCounted(this: AudioBufferSourceNode, ...args: Parameters<AudioBufferSourceNode['start']>) {
      const buf = this.buffer;
      const isSilentUnlock =
        buf !== null &&
        buf.numberOfChannels === 1 &&
        buf.length === 1 &&
        buf.getChannelData(0)[0] === 0;
      if (isSilentUnlock) host.auditCounts.silentUnlocks += 1;
      else host.auditCounts.bufferStarts += 1;
      return startNode.apply(this, args);
    };
  });
});

test('manifest HTTP 404 then 200 recovers on retry without OS speech', async ({ page }) => {
  let fail = true;
  let requests = 0;
  await page.route('**/audio/mr/manifest.json', async (route) => {
    requests += 1;
    if (fail) return route.fulfill({ status: 404, body: '' });
    return route.continue();
  });
  await page.goto('/');
  await page.getByRole('button', { name: start, exact: true }).click();
  const error = page.getByText(audioError, { exact: true });
  await expect(error).toBeVisible();
  const beforeRetry = requests;
  fail = false;
  await page.getByRole('button', { name: retry, exact: true }).click();
  await expect(error).toHaveCount(0);
  await expect(page.locator('[data-flow-state^="scan"], [data-flow-state="confirm"]')).toBeVisible({ timeout: 8_000 });
  expect(requests).toBeGreaterThan(beforeRetry);
  const spoken = await counts(page);
  expect(spoken.getVoices).toBe(0);
  expect(spoken.speak).toBe(0);
});

test('a manifest missing prompt_what recovers when the corrected file arrives', async ({ page }) => {
  let fail = true;
  let requests = 0;
  await page.route('**/audio/mr/manifest.json', async (route) => {
    requests += 1;
    if (!fail) return route.continue();
    const response = await route.fetch();
    const body = (await response.json()) as Record<string, unknown>;
    delete body.prompt_what;
    return route.fulfill({ json: body });
  });
  await page.goto('/');
  await page.getByRole('button', { name: start, exact: true }).click();
  await expect(page.getByText(audioError, { exact: true })).toBeVisible();
  const beforeRetry = requests;
  fail = false;
  await page.getByRole('button', { name: retry, exact: true }).click();
  await expect(page.getByText(audioError, { exact: true })).toHaveCount(0);
  await expect(page.locator('[data-flow-state^="scan"], [data-flow-state="confirm"]')).toBeVisible({ timeout: 8_000 });
  expect(requests).toBeGreaterThan(beforeRetry);
  const spoken = await counts(page);
  expect(spoken.getVoices).toBe(0);
  expect(spoken.speak).toBe(0);
});

test('a repeated manifest failure stays held with retry and stop', async ({ page }) => {
  await page.route('**/audio/mr/manifest.json', (route) => route.fulfill({ status: 404, body: '' }));
  await page.goto('/');
  await page.getByRole('button', { name: start, exact: true }).click();
  const error = page.getByText(audioError, { exact: true });
  await expect(error).toBeVisible();
  await page.getByRole('button', { name: retry, exact: true }).click();
  await expect(error).toBeVisible();
  await expect(page.getByRole('button', { name: stop, exact: true })).toBeVisible();
  await expect(page.locator('[data-flow-state="prompt"]')).toBeVisible();
  await page.getByRole('button', { name: stop, exact: true }).click();
  await expect(page.getByRole('button', { name: start, exact: true })).toBeVisible();
});

test('STOP during an in-flight manifest retry returns home with no playback', async ({ page }) => {
  let release: () => void = () => undefined;
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  let heldRequests = 0;
  let phase: 'fail' | 'hold' = 'fail';
  await page.route('**/audio/mr/manifest.json', async (route) => {
    if (phase === 'fail') return route.fulfill({ status: 404, body: '' });
    heldRequests += 1;
    await held;
    return route.continue();
  });
  await page.goto('/');
  await page.getByRole('button', { name: start, exact: true }).click();
  await expect(page.getByText(audioError, { exact: true })).toBeVisible();
  phase = 'hold';
  const before = heldRequests;
  await page.getByRole('button', { name: retry, exact: true }).click();
  await expect.poll(() => heldRequests).toBeGreaterThan(before);
  await page.getByRole('button', { name: stop, exact: true }).click();
  await expect(page.getByRole('button', { name: start, exact: true })).toBeVisible();
  release();
  await page.waitForTimeout(400);
  await expect(page.getByRole('button', { name: start, exact: true })).toBeVisible();
  await expect(page.locator('[data-flow-state]')).toHaveCount(0);
  const after = await counts(page);
  expect(after.bufferStarts).toBe(0);
  expect(after.silentUnlocks).toBeLessThanOrEqual(1);
  expect(after.speak).toBe(0);
});

test('read-back HTTP 503 keeps the candidate, retries it, and assisted touch does not confirm', async ({ page }) => {
  test.setTimeout(60_000);
  let fail = true;
  await page.route('**/rb_correct.mp3', (route) => {
    if (fail) return route.fulfill({ status: 503, body: '' });
    return route.continue();
  });
  await page.goto('/?testTiming=1&mode=touch');
  await page.getByRole('button', { name: touchStart, exact: true }).click();
  await page.getByRole('button', { name: 'माझ्या गरजा', exact: true }).click();
  await page.getByRole('button', { name: 'काठी' }).click();
  await expect(page.getByText(audioError, { exact: true })).toBeVisible();
  await expect(page.locator('.stage-label').first()).toHaveText('काठी');
  await expect(page.getByRole('button', { name: retry, exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: assist, exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: stop, exact: true })).toBeVisible();
  expect(await confirmedCount(page)).toBe(0);
  const spoken = await counts(page);
  expect(spoken.getVoices).toBe(0);
  expect(spoken.speak).toBe(0);

  await page.getByRole('button', { name: retry, exact: true }).click();
  await expect(page.getByText(audioError, { exact: true })).toBeVisible();
  await expect(page.locator('.stage-label').first()).toHaveText('काठी');

  fail = false;
  await page.getByRole('button', { name: retry, exact: true }).click();
  await expect(page.locator('[data-flow-state="confirm"] .readback-line')).toHaveText('काठी… बरोबर?');
  expect(await confirmedCount(page)).toBe(0);

  await page.goto('/?testTiming=1&mode=touch');
  fail = true;
  await page.getByRole('button', { name: touchStart, exact: true }).click();
  await page.getByRole('button', { name: 'माझ्या गरजा', exact: true }).click();
  await page.getByRole('button', { name: 'काठी' }).click();
  await expect(page.getByText(audioError, { exact: true })).toBeVisible();
  await page.getByRole('button', { name: assist, exact: true }).click();
  await expect(page.locator('[data-flow-state="confirm"] .readback-line')).toHaveText('काठी… बरोबर?');
  expect(await confirmedCount(page)).toBe(0);
  await expect(page.locator('[data-flow-state="result"]')).toHaveCount(0);
});

test('an 800 ms HTTP 503 does not advance at the 300 ms test cap', async ({ page }) => {
  await page.route('**/prompt_what.mp3', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 800));
    return route.fulfill({ status: 503, body: '' });
  });
  await page.goto('/?testTiming=1&mode=touch');
  await page.getByRole('button', { name: touchStart, exact: true }).click();
  await page.waitForTimeout(350);
  await expect(page.locator('[data-flow-state="prompt"]')).toBeVisible();
  await expect(page.locator('[data-flow-state="scan.listening"]')).toHaveCount(0);
  await expect(page.getByText(audioError, { exact: true })).toBeVisible({ timeout: 4_000 });
  await expect(page.locator('[data-flow-state="prompt"]')).toBeVisible();
  expect((await counts(page)).speak).toBe(0);
});

test('an 800 ms HTTP 200 does not advance before fetch and decode succeed', async ({ page }) => {
  await page.route('**/prompt_what.mp3', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 800));
    return route.continue();
  });
  await page.goto('/?testTiming=1&mode=touch');
  await page.getByRole('button', { name: touchStart, exact: true }).click();
  await page.waitForTimeout(350);
  await expect(page.locator('[data-flow-state="prompt"]')).toBeVisible();
  await expect(page.locator('[data-flow-state^="scan"]')).toBeVisible({ timeout: 8_000 });
  expect((await counts(page)).speak).toBe(0);
  expect((await counts(page)).getVoices).toBe(0);
});
