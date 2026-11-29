// Runs the touch flow against the published live link in installed Chrome and reports every failed request.
// Usage: node scripts/verify-live.mjs [url]
import { chromium } from '@playwright/test';

const base = process.argv[2] ?? 'https://dhruv-patil-1020.github.io/nivad/';
const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: 412, height: 915 } });
const failed = [];
const hosts = new Set();
const clips = [];

page.on('response', (response) => {
  const url = new URL(response.url());
  hosts.add(url.host);
  if (url.pathname.includes('/audio/mr/')) clips.push(`${response.status()} ${url.pathname}`);
  if (response.status() >= 400) failed.push(`${response.status()} ${url.pathname}`);
});
page.on('pageerror', (error) => failed.push(`pageerror ${error.message}`));

await page.goto(`${base}?testTiming=1&mode=touch`);
await page.getByRole('button', { name: 'काय हवंय? — सुरू करा' }).click();
await page.getByRole('button', { name: 'वापरायची वस्तू' }).click();
await page.getByRole('button', { name: 'काठी' }).click();
await page.locator('[data-flow-state="confirm"]').waitFor();
await page.getByRole('button', { name: 'हो' }).click();
await page.locator('[data-flow-state="result"]').waitFor();
const resultLine = await page.locator('.result-line').textContent();

console.log(JSON.stringify({ base, resultLine, hosts: [...hosts], clips: clips.length, clipSample: clips.slice(0, 4), failed }, null, 2));
await browser.close();
process.exit(failed.length === 0 && resultLine === 'आबांनी हे निवडलं' ? 0 : 1);
