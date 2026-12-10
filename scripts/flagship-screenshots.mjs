// Run against a local production preview. Chrome uses a synthetic microphone, never the host mic.
import { chromium, expect } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';

const out = resolve('docs/screenshots/sprint-b-flagship');
await mkdir(out, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', args: [
  '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream',
  '--use-file-for-fake-audio-capture=' + resolve('tests/fixtures/audio/silence.wav'),
] });
const url = 'http://127.0.0.1:4173/';
const sizes = [[320,640],[390,844],[412,915]];
async function capture([width,height]) {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1,
    hasTouch: true, isMobile: true, permissions: ['microphone'], serviceWorkers: 'block' });
  page.setDefaultTimeout(12000);
  const failures = [];
  page.on('pageerror', (error) => failures.push(error.message));
  await page.addInitScript(() => {
    window.calls = { getVoices: 0, speak: 0, mic: 0 };
    for (const key of ['getVoices', 'speak']) {
      speechSynthesis[key] = () => { window.calls[key]++; return []; };
    }
    const gum = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    navigator.mediaDevices.getUserMedia = (...args) => { window.calls.mic++; return gum(...args); };
  });
  const btn = (name) => page.getByRole('button', { name, exact: true });
  const tap = (name) => btn(name).tap();
  async function shot(name) {
    await page.evaluate(async () => {
      await document.fonts.ready;
      await Promise.all(Array.from(document.images, (img) => img.decode()));
    });
    const audit = await page.evaluate(() => {
      const scope = document.querySelector('dialog[open]') || document;
      const small = Array.from(scope.querySelectorAll('button')).filter((el) => {
        const rect = el.getBoundingClientRect();
        return rect.height && (rect.height < 47.9 || rect.width < 47.9);
      }).map((el) => el.innerText);
      const stop = document.querySelector('.bed-stop')?.getBoundingClientRect();
      return { small, excess: document.documentElement.scrollWidth - innerWidth,
        stop: stop && [stop.y, stop.right], calls: window.calls };
    });
    console.log(width, name, JSON.stringify(audit));
    expect(audit.excess).toBeLessThanOrEqual(0);
    expect(audit.small).toEqual([]);
    expect(audit.calls.getVoices + audit.calls.speak).toBe(0);
    if (audit.stop) {
      await expect(btn('थांबा')).toHaveCount(1);
      await expect(page.locator('.utility')).toHaveCount(0);
      expect(audit.stop[0]).toBeGreaterThanOrEqual(0);
      expect(audit.stop[0]).toBeLessThan(24);
    }
    await page.screenshot({ path: resolve(out, width+'x'+height+'-'+name+'.png'), fullPage: false });
  }
  const waitForMode = (mode) => expect(btn(mode)).toHaveAttribute('aria-pressed','true');
  const wait = () => expect(page.locator('.status-pill')).toHaveText('निवडीची वाट पाहतोय');
  const back = async () => { await tap('थांबा'); await expect(page.locator('.start-session')).toBeEnabled(); };
  const choose = async () => {
    await tap('ही निवड आहे');
    await page.locator('[data-flow-state="confirm"]').waitFor();
    await expect(btn('हो — बरोबर')).not.toBeFocused();
    await page.waitForTimeout(380);
  };
  await page.goto(url);
  await expect(page.locator('.start-session')).toBeEnabled();
  await shot('home-preferences');
  const enlarge = (factor) => page.evaluate((factor) => { document.documentElement.style.fontSize = factor; },factor);
  await enlarge('150%');
  await shot('home-enlarged');
  await enlarge('');
  await page.locator('.daily-question').evaluate((el) => el.scrollIntoView({block:'center'}));
  await shot('decision');
  await page.locator('.daily-question').tap();
  await wait();
  await shot('decision-radio');
  await back();
  await tap('माझी माणसं');
  await wait();
  await shot('grandson');
  await choose();
  await shot('confirmation');
  await tap('नाही — पुन्हा विचारूया');
  await page.locator('.run-note').waitFor();
  await shot('rejected');
  await back();
  await tap('माझी माणसं');
  await choose();
  await tap('खात्री नाही');
  await page.locator('.run-note').waitFor();
  await shot('uncertain');
  await back();
  await tap('माझी माणसं');
  await choose();
  await tap('हो — बरोबर');
  await page.locator('[data-flow-state="result"]').waitFor();
  await page.waitForTimeout(4600);
  await shot('result');
  await back();
  await tap('माझ्या गरजा');
  await wait();
  await shot('stick');
  await tap('दुसरं काही');
  await tap('दुसरं काही');
  await wait();
  await expect(page.locator('.stage-label')).toHaveText('रुमाल');
  await shot('handkerchief');
  await back();
  await tap('घरच्या गोष्टी');
  await tap('पुढचा पर्याय');
  await tap('पुढचा पर्याय');
  await wait();
  await expect(page.locator('.stage-label')).toHaveText('हीटर');
  await shot('heater');
  await back();
  await page.locator('.welcome-head button').tap();
  await page.getByText('गरजा आधी',{exact:true}).tap();
  await expect(page.getByRole('radio',{name:'गरजा आधी'})).toBeChecked();
  await tap('मागे');
  await page.locator('[data-layout="needs"]').waitFor();
  await shot('home-needs');
  await tap('स्पर्शाने निवड');
  await waitForMode('स्पर्शाने निवड');
  await shot('mode-touch');
  await tap('माझ्या गरजा');
  await page.locator('.touch-page').waitFor();
  await shot('touch-choices');
  await back();
  await tap('आवाजाने निवड');
  await waitForMode('आवाजाने निवड');
  await page.locator('[data-yamnet="ready"]').waitFor();
  await shot('mode-voice');
  expect(await page.evaluate(() => window.calls.mic)).toBe(0);
  await tap('माझ्या गरजा');
  await page.locator('[data-flow-state="scan.listening"]').waitFor();
  await page.waitForTimeout(750);
  await shot('voice');
  await back();
  await tap('मदतीने निवड');
  await waitForMode('मदतीने निवड');
  await tap('आजच्या गोष्टी');
  const field = page.locator('#today-lines');
  await expect(field).toBeFocused();
  await field.fill('आज चहा एकत्र घेऊया');
  await tap('रेकॉर्ड करा आज चहा एकत्र घेऊया');
  await page.getByRole('timer').waitFor();
  await page.waitForTimeout(1300);
  await shot('recording');
  await tap('थांबवा आज चहा एकत्र घेऊया');
  await tap('ऐकून पहा');
  await page.locator('progress').waitFor();
  await shot('preview');
  await tap('जतन करा');
  await btn('ऐका आज चहा एकत्र घेऊया').waitFor();
  await field.fill('आज जेवण एकत्र करूया');
  await page.locator('[data-review]').waitFor();
  await shot('review');
  expect(failures).toEqual([]);
  await page.close();
}
try { await Promise.all(sizes.map(capture)); } finally { await browser.close(); }
