// Run after VITE_BASE=/nivad/ npm run build. No SPA rewrite for missing assets.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { chromium } from '@playwright/test';
import { preview } from 'vite';

const server = await preview({
  configFile: false, base: '/nivad/', appType: 'mpa',
  preview: { host: '127.0.0.1', port: 0 },
});
const base = new URL('/nivad/', server.resolvedUrls.local[0]);
try {
  const worker = await readFile('dist/sw.js', 'utf8');
  const urls = [...worker.matchAll(/\{url:"([^"]+)"/g)].map(m => new URL(m[1], base).href);
  assert(urls.length > 0);
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    const context = await browser.newContext();
    const page = await context.newPage();
    await page.goto(base.href);
    await page.locator('[data-offline-ready]').waitFor({ timeout: 60000 });
    const cached = await page.evaluate(async () => {
      const entries = await Promise.all((await caches.keys()).map(async key => (await caches.open(key)).keys()));
      return entries.flat().map(req => req.url.split('?')[0]);
    });
    for (const url of urls) assert(cached.includes(url), 'Missing from first install: ' + url);
    console.log('First load controlled, cached URLs:', urls.length);
    await context.setOffline(true);
    const cdp = await context.newCDPSession(page);
    await cdp.send('Network.enable');
    await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
    const reload = await page.reload();
    assert(reload?.fromServiceWorker());
    await page.locator('.start-session').waitFor();
    await page.close();
    for (const path of ['', 'index.html', '?mode=voice#/home', 'index.html?mode=touch', '#/home']) {
      const tab = await context.newPage();
      const response = await tab.goto(new URL(path, base).href);
      assert(response?.fromServiceWorker());
      await tab.locator('.start-session').waitFor();
      await tab.close();
      console.log('Offline reopen OK', base.pathname + path);
    }
  } finally {
    await browser.close();
  }
} finally {
  await server.close();
}
