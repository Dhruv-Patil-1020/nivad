import { expect, test } from './fixture';

const portraits = ['son.jpg', 'daughter-in-law.jpg', 'grandson.jpg'];

async function precacheReport(page: import('@playwright/test').Page) {
  return page.evaluate(async () => {
    const urls: string[] = [];
    for (const name of await caches.keys()) {
      const cache = await caches.open(name);
      for (const request of await cache.keys()) urls.push(request.url);
    }
    return urls;
  });
}

test('airplane mode reloads the precached shell and still confirms by touch', async ({ page, context }) => {
  test.setTimeout(180_000);

  const sw = await page.request.get('/sw.js');
  expect(sw.status()).toBe(200);
  expect(sw.headers()['content-type'] ?? '').toMatch(/javascript/);
  const manifest = await page.request.get('/manifest.webmanifest');
  expect(manifest.status()).toBe(200);

  await page.goto('/?testTiming=1&mode=touch');
  await page.waitForFunction(async () => {
    const registration = await navigator.serviceWorker.ready;
    return Boolean(registration.active && navigator.serviceWorker.controller);
  });

  let urls: string[] = [];
  await expect
    .poll(async () => {
      urls = await precacheReport(page);
      const paths = urls.map((url) => {
        try {
          return new URL(url).pathname;
        } catch {
          return url;
        }
      });
      return {
        tflite: paths.some((item) => item.endsWith('yamnet.tflite')),
        wasm: paths.some((item) => item.endsWith('audio_wasm_internal.wasm')),
        mp3: new Set(paths.filter((item) => item.includes('/audio/mr/') && item.endsWith('.mp3'))).size,
        portraits: paths.filter((item) => portraits.includes(item.split('/').pop() ?? '')).length,
      };
    }, { timeout: 60_000 })
    .toEqual({ tflite: true, wasm: true, mp3: 40, portraits: 0 });

  await context.setOffline(true);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('heading', { name: 'निवड' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'सगळं विचारा — सुरू करा' })).toBeVisible();
  await page.getByRole('button', { name: 'सगळं विचारा — सुरू करा' }).click();
  await expect(page.getByRole('button', { name: 'गरजा', exact: true })).toBeVisible({ timeout: 20_000 });
  await page.getByRole('button', { name: 'गरजा', exact: true }).click();
  await expect(page.getByRole('button', { name: 'काठी' })).toBeVisible({ timeout: 15_000 });
  await page.getByRole('button', { name: 'काठी' }).click();
  await expect(page.locator('[data-flow-state="confirm"]')).toBeVisible({ timeout: 15_000 });
  await page.getByRole('button', { name: 'हो' }).click();
  await expect(page.locator('[data-flow-state="result"]')).toBeVisible({ timeout: 15_000 });
  await expect(page.locator('.result-line')).toHaveText('आबांनी हे निवडलं');
});
