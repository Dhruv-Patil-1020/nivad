// Captures the deck screenshots from the running app (default: the published live link).
// Usage: node deck/capture.mjs [url]
import { chromium } from '@playwright/test';
import { fileURLToPath } from 'node:url';

const base = process.argv[2] ?? 'https://dhruv-patil-1020.github.io/nivad/';
const out = (name) => fileURLToPath(new URL(`./img/${name}.png`, import.meta.url));
const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2 });

await page.goto(base);
await page.getByRole('button', { name: 'काय हवंय? — सुरू करा' }).waitFor();
await page.locator('[data-mode-line="loaded"]').waitFor();
await page.screenshot({ path: out('home') });

await page.getByRole('button', { name: 'सेटिंग्ज' }).click();
await page.getByRole('heading', { name: 'सेटिंग्ज' }).waitFor();
await page.screenshot({ path: out('settings') });

await page.goto(base);
await page.getByRole('button', { name: 'वस्तू' }).click();
await page.getByRole('button', { name: '+ नवीन वस्तू' }).click();
await page.getByRole('textbox', { name: 'नाव (मराठीत)' }).waitFor();
await page.screenshot({ path: out('editor') });

await page.goto(`${base}?testTiming=1&mode=touch`);
await page.getByRole('button', { name: 'काय हवंय? — सुरू करा' }).click();
await page.getByRole('button', { name: 'वापरायची वस्तू' }).waitFor();
await page.locator('[data-flow-state^="scan"]').waitFor();
await page.screenshot({ path: out('category') });

await page.getByRole('button', { name: 'वापरायची वस्तू' }).click();
// Example run on the spectacles: the repository ships a real photo for it, not for the stick.
await page.getByRole('button', { name: 'चष्मा' }).waitFor();
await page.locator('img.stage-photo-img').first().waitFor();
await page.screenshot({ path: out('item') });

await page.getByRole('button', { name: 'चष्मा' }).click();
await page.locator('[data-flow-state="confirm"]').waitFor();
await page.screenshot({ path: out('confirm') });

await page.getByRole('button', { name: 'हो' }).click();
await page.locator('[data-flow-state="result"]').waitFor();
await page.screenshot({ path: out('result') });

await browser.close();
console.log('captured home, settings, editor, category, item, confirm, result');
