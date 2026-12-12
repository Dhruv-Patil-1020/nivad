import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { readFile } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import type { Browser, BrowserContext, Page } from '@playwright/test';
import { expect, test } from './fixture';

const manifestPath = '/audio/mr/manifest.json';
const root = resolve('dist');
const start = 'स्पर्शाने सगळं विचारा — सुरू करा';
const retry = 'पुन्हा प्रयत्न करा';
const assist = 'स्पर्शाने निवडायला मदत करा';
const stop = 'थांबा';
const audioError = 'आवाज वाजला नाही. स्पर्शाने निवडता येईल.';

const mime: Record<string, string> = {
  '.html': 'text/html',
  '.js': 'application/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.mp3': 'audio/mpeg',
  '.wasm': 'application/wasm',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.webmanifest': 'application/manifest+json',
  '.tflite': 'application/octet-stream',
};

type Origin = {
  origin: string;
  hits: Array<{ url: string; repaired: boolean }>;
  close: () => Promise<void>;
  setRepaired: (value: boolean) => void;
  setStall: (value: boolean) => void;
  releaseStall: () => void;
};

async function serveDist(): Promise<Origin> {
  const valid = await readFile(root + manifestPath, 'utf8');
  const missing = JSON.parse(valid) as Record<string, unknown>;
  delete missing.prompt_what;
  const hits: Origin['hits'] = [];
  let repaired = false;
  let stall = false;
  let releaseStall: () => void = () => undefined;
  const server = createServer(async (req, res) => {
    const url = new URL(req.url ?? '/', 'http://127.0.0.1');
    if (url.pathname === manifestPath) {
      hits.push({ url: req.url ?? '', repaired });
      if (stall) await new Promise<void>((resolveHold) => { releaseStall = () => resolveHold(); });
      const body = repaired ? valid : JSON.stringify(missing);
      res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'public, max-age=3600' });
      res.end(body);
      return;
    }
    const filePath = resolve(root, `.${url.pathname === '/' ? '/index.html' : url.pathname}`);
    if (!filePath.startsWith(root + sep) && filePath !== root) {
      res.writeHead(403).end();
      return;
    }
    try {
      const bytes = await readFile(filePath);
      res.writeHead(200, { 'content-type': mime[extname(filePath)] ?? 'application/octet-stream' });
      res.end(bytes);
    } catch {
      res.writeHead(404).end();
    }
  });
  await new Promise<void>((resolveListen) => server.listen(0, '127.0.0.1', () => resolveListen()));
  const port = (server.address() as AddressInfo).port;
  return {
    origin: `http://127.0.0.1:${port}`,
    hits,
    setRepaired: (value) => { repaired = value; },
    setStall: (value) => { stall = value; },
    releaseStall: () => releaseStall(),
    close: () => new Promise((resolveClose) => server.close(() => resolveClose())),
  };
}

async function openControlled(browser: Browser, origin: string): Promise<{ context: BrowserContext; page: Page }> {
  const context = await browser.newContext({ serviceWorkers: 'allow', permissions: ['microphone'] });
  const page = await context.newPage();
  await page.addInitScript(() => {
    const host = window as unknown as {
      audioAudit: { getVoices: number; speak: number; bufferStarts: number; silentUnlocks: number };
    };
    host.audioAudit = { getVoices: 0, speak: 0, bufferStarts: 0, silentUnlocks: 0 };
    const synth = window.speechSynthesis;
    const voices = synth.getVoices.bind(synth);
    synth.getVoices = () => {
      host.audioAudit.getVoices += 1;
      return voices();
    };
    const speak = synth.speak.bind(synth);
    synth.speak = (utterance: SpeechSynthesisUtterance) => {
      host.audioAudit.speak += 1;
      speak(utterance);
    };
    const startNode = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function counted(this: AudioBufferSourceNode, ...args: Parameters<AudioBufferSourceNode['start']>) {
      const buf = this.buffer;
      const isSilentUnlock =
        buf !== null &&
        buf.numberOfChannels === 1 &&
        buf.length === 1 &&
        buf.getChannelData(0)[0] === 0;
      if (isSilentUnlock) host.audioAudit.silentUnlocks += 1;
      else host.audioAudit.bufferStarts += 1;
      return startNode.apply(this, args);
    };
  });
  await page.goto(`${origin}/?testTiming=1&mode=touch`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null, undefined, { timeout: 30_000 });
  return { context, page };
}

async function cachedPrompt(page: Page): Promise<string | null> {
  return page.evaluate(async (path) => {
    for (const name of await caches.keys()) {
      if (!name.includes('workbox-precache')) continue;
      const cache = await caches.open(name);
      for (const key of await cache.keys()) {
        if (new URL(key.url).pathname !== path) continue;
        const body = await (await cache.match(key))?.json() as { prompt_what?: { file?: string } } | undefined;
        return body?.prompt_what?.file ?? null;
      }
    }
    return null;
  }, manifestPath);
}

test.describe.configure({ mode: 'serial' });

test('incomplete precached manifest recovers on retry, reload, and offline', async ({ browser }) => {
  test.setTimeout(120_000);
  const served = await serveDist();
  const trace: string[] = [];
  const note = (line: string) => {
    trace.push(line);
    console.log(line);
  };
  try {
    const { context, page } = await openControlled(browser, served.origin);
    const button = (name: string) => page.getByRole('button', { name, exact: true });
    note('1 controlling service worker installed with incomplete manifest');
    expect(await page.evaluate(() => navigator.serviceWorker.controller !== null)).toBe(true);
    expect(await cachedPrompt(page)).toBeNull();
    await button(start).click();
    await expect(page.getByText(audioError, { exact: true })).toBeVisible();
    const spoken = await page.evaluate(() => (window as unknown as { audioAudit: { getVoices: number; speak: number } }).audioAudit);
    expect(spoken.getVoices).toBe(0);
    expect(spoken.speak).toBe(0);
    note('2 missing prompt_what blocks spoken playback without OS speech');
    served.setRepaired(true);
    const before = served.hits.length;
    await button(retry).click();
    await expect.poll(() => served.hits.length).toBeGreaterThan(before);
    await expect(page.getByText(audioError, { exact: true })).toHaveCount(0);
    await expect(page.locator('[data-flow-state^="scan"]')).toBeVisible({ timeout: 8_000 });
    expect(await cachedPrompt(page)).toBe('prompt_what.mp3');
    note('3-6 retry reached origin, accepted the compatible manifest, and resumed');
    served.setRepaired(false);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
    await button(start).click();
    await expect(page.locator('[data-flow-state^="scan"]')).toBeVisible({ timeout: 8_000 });
    await expect(page.getByText(audioError, { exact: true })).toHaveCount(0);
    note('7-8 reload stayed controlled and the repaired cache did not restore the failure');
    await context.setOffline(true);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
    await button(start).click();
    await button('माझ्या गरजा').click();
    await button('काठी').click();
    await expect(page.locator('[data-flow-state="confirm"] .readback-line')).toHaveText('काठी… बरोबर?', { timeout: 8_000 });
    const after = await page.evaluate(() => (window as unknown as { audioAudit: { getVoices: number; speak: number } }).audioAudit);
    expect(after.getVoices).toBe(0);
    expect(after.speak).toBe(0);
    note('9-10 offline reload spoke from the corrected cache');
    await context.close();
  } finally {
    console.log(trace.join('\n'));
    await served.close();
  }
});

test('a still-broken origin stays held with retry, assisted touch, and stop', async ({ browser }) => {
  test.setTimeout(90_000);
  const served = await serveDist();
  try {
    const { context, page } = await openControlled(browser, served.origin);
    const button = (name: string) => page.getByRole('button', { name, exact: true });
    await button(start).click();
    await expect(page.getByText(audioError, { exact: true })).toBeVisible();
    const first = served.hits.length;
    await button(retry).click();
    await expect.poll(() => served.hits.length).toBeGreaterThan(first);
    await expect(page.getByText(audioError, { exact: true })).toBeVisible();
    const mid = served.hits.length;
    await page.waitForTimeout(1_000);
    expect(served.hits.length).toBe(mid);
    await button(retry).click();
    await expect.poll(() => served.hits.length).toBeGreaterThan(mid);
    await expect(page.getByText(audioError, { exact: true })).toBeVisible();
    await expect(button(retry)).toBeEnabled();
    await expect(button(assist)).toBeEnabled();
    await expect(button(stop)).toBeEnabled();
    await button(assist).click();
    await expect(page.locator('button[data-stage]')).toBeVisible({ timeout: 8_000 });
    await button(stop).click();
    await expect(button(start)).toBeVisible();
    const spoken = await page.evaluate(() => (window as unknown as { audioAudit: { getVoices: number; speak: number } }).audioAudit);
    expect(spoken.getVoices).toBe(0);
    expect(spoken.speak).toBe(0);
    await context.close();
  } finally {
    await served.close();
  }
});

test('stop during an in-flight retry returns home without playback', async ({ browser }) => {
  test.setTimeout(90_000);
  const served = await serveDist();
  try {
    const { context, page } = await openControlled(browser, served.origin);
    const button = (name: string) => page.getByRole('button', { name, exact: true });
    await button(start).click();
    await expect(page.getByText(audioError, { exact: true })).toBeVisible();
    served.setRepaired(true);
    served.setStall(true);
    const before = served.hits.length;
    await button(retry).click();
    await expect.poll(() => served.hits.length).toBeGreaterThan(before);
    await button(stop).click();
    await expect(button(start)).toBeVisible();
    served.releaseStall();
    await page.waitForTimeout(500);
    const spoken = await page.evaluate(
      () =>
        (
          window as unknown as {
            audioAudit: { getVoices: number; speak: number; bufferStarts: number; silentUnlocks: number };
          }
        ).audioAudit,
    );
    expect(spoken.bufferStarts).toBe(0);
    expect(spoken.silentUnlocks).toBeLessThanOrEqual(1);
    expect(spoken.getVoices).toBe(0);
    expect(spoken.speak).toBe(0);
    await expect(page.locator('[data-flow-state="confirm"]')).toHaveCount(0);
    await context.close();
  } finally {
    served.releaseStall();
    await served.close();
  }
});
