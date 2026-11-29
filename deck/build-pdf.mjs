// Builds deck/Nivad-pitch.pdf from deck/deck.html and writes one PNG per slide for checking.
// Usage: node deck/build-pdf.mjs [previewDir]
import { chromium } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const html = new URL('./deck.html', import.meta.url);
const pdf = fileURLToPath(new URL('./Nivad-pitch.pdf', import.meta.url));
const previewDir = process.argv[2];

const source = readFileSync(html, 'utf8');
for (const banned of ['TODO', '[MEASURED', 'lorem', 'XX']) {
  if (source.includes(banned)) throw new Error(`deck.html still contains "${banned}"`);
}

const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto(html.href);
await page.evaluate(() => document.fonts.ready);

const overflow = await page.$$eval('section.slide', (slides) =>
  slides
    .map((slide, index) => ({ index: index + 1, over: slide.scrollHeight - slide.clientHeight }))
    .filter((slide) => slide.over > 1),
);
if (overflow.length) throw new Error(`slides overflow 720px: ${JSON.stringify(overflow)}`);

// Content must stay above the footer rule (slide height minus the 64px bottom padding).
const crowded = await page.$$eval('section.slide', (slides) =>
  slides
    .map((slide, index) => {
      const top = slide.getBoundingClientRect().top;
      const bottoms = [...slide.querySelectorAll('*')]
        .filter((element) => !element.closest('.footer'))
        .map((element) => element.getBoundingClientRect().bottom - top);
      return { index: index + 1, bottom: Math.round(Math.max(0, ...bottoms)) };
    })
    .filter((slide) => slide.bottom > 658),
);
if (crowded.length) throw new Error(`content reaches the footer: ${JSON.stringify(crowded)}`);

await page.pdf({ path: pdf, width: '1280px', height: '720px', printBackground: true, preferCSSPageSize: true });

if (previewDir) {
  const slides = await page.$$('section.slide');
  for (const [index, slide] of slides.entries()) {
    await slide.screenshot({ path: `${previewDir}/slide-${String(index + 1).padStart(2, '0')}.png` });
  }
}
await browser.close();
console.log(`wrote ${pdf}`);
