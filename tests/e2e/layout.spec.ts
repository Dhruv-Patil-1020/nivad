import type { Page } from '@playwright/test';
import { expect, test } from './fixture';
import { openOffered, startTouch } from './touch';

const viewports = [
  { width: 320, height: 640, row: 'phone-portrait' },
  { width: 360, height: 800, row: 'phone-portrait' },
  { width: 412, height: 915, row: 'phone-portrait' },
  { width: 800, height: 360, row: 'phone-landscape' },
  { width: 768, height: 1024, row: 'tablet-portrait' },
  { width: 1280, height: 800, row: 'desktop' },
] as const;

type Metrics = {
  scrollWidth: number;
  innerWidth: number;
  scrollHeight: number;
  innerHeight: number;
  frameHeight: number;
  columnHeight: number;
  controlsPosition: string;
  stageRight: number;
  controlsLeft: number;
  controlsTop: number;
  stageBottom: number;
  buttonHeights: number[];
  label: string;
  labelClipped: boolean;
  fixedCoversFocus: boolean;
  outlineWidth: string;
  outlineStyle: string;
};

async function measure(page: Page): Promise<Metrics> {
  return page.evaluate(() => {
    const root = document.documentElement;
    const frame = document.querySelector('.stage-frame');
    const stage = document.querySelector('.run-stage');
    const controls = document.querySelector('.run-controls');
    const label = document.querySelector('.readback-line, .stage-label:not(.sr-only)');
    const buttons = [...document.querySelectorAll('.big-button[data-size="person"]')];
    const frameBox = frame?.getBoundingClientRect();
    const stageBox = stage?.getBoundingClientRect();
    const controlsBox = controls?.getBoundingClientRect();
    let labelClipped = false;
    let labelDetail = '';
    if (label) {
      const style = getComputedStyle(label);
      const clamp = style.getPropertyValue('-webkit-line-clamp');
      const widthOver = label.scrollWidth - label.clientWidth;
      const heightOver = label.scrollHeight - label.clientHeight;
      const hidden =
        style.overflowX === 'hidden' ||
        style.overflowX === 'clip' ||
        style.overflowY === 'hidden' ||
        style.overflowY === 'clip' ||
        style.textOverflow === 'ellipsis' ||
        (clamp !== '' && clamp !== 'none');
      labelDetail = `overflow ${style.overflowX}/${style.overflowY} clamp ${clamp || 'none'} over ${widthOver}x${heightOver} font ${style.fontSize}`;
      labelClipped = hidden || widthOver > 4 || heightOver > 4;
    }
    const active = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const activeBox = active?.getBoundingClientRect();
    const bar = controls;
    const controlsStyle = bar ? getComputedStyle(bar) : null;
    const fixed = controlsStyle?.position === 'fixed';
    let fixedCoversFocus = false;
    if (bar && fixed && activeBox && controlsBox && active && !bar.contains(active)) {
      const overlaps = !(
        activeBox.bottom <= controlsBox.top + 1 ||
        activeBox.top >= controlsBox.bottom - 1 ||
        activeBox.right <= controlsBox.left + 1 ||
        activeBox.left >= controlsBox.right - 1
      );
      fixedCoversFocus = overlaps;
    }
    const outline = active ? getComputedStyle(active) : null;
    return {
      scrollWidth: root.scrollWidth,
      innerWidth: window.innerWidth,
      scrollHeight: root.scrollHeight,
      innerHeight: window.innerHeight,
      frameHeight: frameBox?.height ?? 0,
      columnHeight: stageBox?.height ?? 0,
      controlsPosition: controlsStyle?.position ?? '',
      stageRight: stageBox?.right ?? 0,
      controlsLeft: controlsBox?.left ?? 0,
      controlsTop: controlsBox?.top ?? 0,
      stageBottom: stageBox?.bottom ?? 0,
      buttonHeights: buttons.map((button) => button.getBoundingClientRect().height),
      label: `${label?.textContent ?? ''} | ${labelDetail}`,
      labelClipped,
      fixedCoversFocus,
      outlineWidth: outline?.outlineWidth ?? '',
      outlineStyle: outline?.outlineStyle ?? '',
    };
  });
}

for (const viewport of viewports) {
  test(`communicate layout ${viewport.width}x${viewport.height}`, async ({ page }) => {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await startTouch(page);
    const option = page.getByRole('button', { name: 'माझी माणसं', exact: true });
    await expect(option).toBeVisible();
    await expect(page.locator('[data-flow-state="scan.listening"]')).toBeVisible();
    await expect(page.getByText('स्पर्श करून निवडा')).toBeVisible();
    for (let step = 0; step < 8; step += 1) {
      if (await option.evaluate((element) => element === document.activeElement)) break;
      await page.keyboard.press('Tab');
    }
    await expect(option).toBeFocused();
    await page.screenshot({
      path: `docs/screenshots/layout-${viewport.width}x${viewport.height}-communicate.png`,
    });

    const scan = await measure(page);
    expect(scan.scrollWidth, `horizontal ${scan.scrollWidth} > ${scan.innerWidth}`).toBeLessThanOrEqual(
      scan.innerWidth,
    );
    expect(scan.scrollHeight, `vertical ${scan.scrollHeight} > ${scan.innerHeight}`).toBeLessThanOrEqual(
      scan.innerHeight + 1,
    );
    expect(scan.label.startsWith('माझी माणसं'), scan.label).toBe(true);
    expect(scan.labelClipped, scan.label).toBe(false);
    expect(scan.fixedCoversFocus, 'fixed bar covers the focused stage').toBe(false);
    expect(scan.buttonHeights.length).toBeGreaterThan(0);
    const minButton = 48;
    for (const buttonHeight of scan.buttonHeights) {
      expect(buttonHeight).toBeGreaterThanOrEqual(minButton - 0.5);
    }
    expect(scan.frameHeight).toBeGreaterThan(40);
    if (viewport.row === 'phone-portrait' || viewport.row === 'tablet-portrait') {
      expect(scan.controlsPosition).toBe('static');
      expect(scan.controlsTop).toBeGreaterThanOrEqual(scan.stageBottom - 1);
    } else {
      expect(scan.controlsPosition).toBe('static');
      expect(scan.controlsLeft).toBeGreaterThanOrEqual(scan.stageRight - 1);
    }
    expect(scan.outlineStyle).not.toBe('none');
    expect(Number.parseFloat(scan.outlineWidth)).toBeGreaterThanOrEqual(3);

    await openOffered(page, 'माझ्या गरजा');
    await page.getByRole('button', { name: 'काठी' }).click();
    await expect(page.locator('[data-flow-state="confirm"]')).toBeVisible();
    await expect(page.locator('[data-bedside="item"]')).toBeVisible();
    await page.getByRole('button', { name: 'हो' }).focus();
    await page.screenshot({
      path: `docs/screenshots/layout-${viewport.width}x${viewport.height}-confirm.png`,
    });
    const confirm = await measure(page);
    expect(confirm.scrollWidth).toBeLessThanOrEqual(confirm.innerWidth);
    expect(confirm.scrollHeight).toBeLessThanOrEqual(confirm.innerHeight + 1);
    expect(confirm.label.startsWith('काठी'), confirm.label).toBe(true);
    expect(confirm.labelClipped, confirm.label).toBe(false);
    expect(confirm.fixedCoversFocus).toBe(false);
    expect(confirm.frameHeight).toBeGreaterThan(40);
    const names = ['नाही — पुन्हा विचारूया', 'हो — बरोबर', 'थांबा'];
    for (const name of names) {
      const box = await page.getByRole('button', { name, exact: true }).boundingBox();
      expect(box?.height ?? 0).toBeGreaterThanOrEqual(minButton - 0.5);
    }
    const stop = page.getByRole('button', { name: 'थांबा', exact: true });
    await expect(stop).toHaveCount(1);
    const header = page.locator('.bed-top');
    await expect(header).toHaveCSS('position', 'sticky');
    const top = await stop.boundingBox();
    expect(top!.y).toBeLessThan(24);
    expect(top!.x).toBeGreaterThan(viewport.width / 2);
    if (viewport.row === 'phone-portrait' || viewport.row === 'tablet-portrait') {
      expect(confirm.controlsPosition).toBe('static');
      expect(confirm.controlsTop).toBeGreaterThanOrEqual(confirm.stageBottom - 1);
      const yes = await page.getByRole('button', { name: 'हो — बरोबर', exact: true }).boundingBox();
      expect(yes).not.toBeNull();
      const exits = [];
      for (const name of ['नाही — पुन्हा विचारूया', 'खात्री नाही', 'मागे जा', 'दुसरं काही']) {
        const box = await page.getByRole('button', { name, exact: true }).boundingBox();
        expect(box).not.toBeNull();
        if (box) exits.push(box);
      }
      if (yes) {
        const tops = exits.map((box) => box.y);
        expect(yes.y + yes.height).toBeLessThanOrEqual(Math.min(...tops));
        const [no, ...secondary] = exits;
        expect(no!.width).toBeCloseTo(yes.width, 0);
        const row = secondary.map((box) => box.y);
        expect(no!.y + no!.height).toBeLessThanOrEqual(Math.min(...row));
        expect(Math.max(...row) - Math.min(...row)).toBeLessThanOrEqual(4);
        expect(yes.width).toBeGreaterThanOrEqual(secondary.reduce((width, box) => width + box.width, 0) - 4);
        for (const box of exits) {
          expect(box.width).toBeGreaterThanOrEqual(48);
          expect(box.height).toBeGreaterThanOrEqual(48);
        }
      }
    } else {
      expect(confirm.controlsPosition).toBe('static');
      expect(confirm.controlsLeft).toBeGreaterThanOrEqual(confirm.stageRight - 1);
    }
  });
}

async function expectNoHorizontalOverflow(page: Page): Promise<void> {
  const widths = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  expect(widths.scrollWidth, `horizontal ${widths.scrollWidth} > ${widths.innerWidth}`).toBeLessThanOrEqual(
    widths.innerWidth,
  );
}

test('history does not overflow at 320x640', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('/');
  await page.getByRole('button', { name: 'इतिहास' }).click();
  await expect(page.getByRole('heading', { name: 'आजच्या निवडी' })).toBeVisible();
  await expectNoHorizontalOverflow(page);
});

test('enrollment does not overflow at 320x640', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('/');
  await page.getByRole('button', { name: 'आवाजाने निवड' }).click();
  await expect(page.getByRole('button', { name: 'आवाजाने निवड' })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: '५ हा नोंदवा' }).click();
  await expect(page.getByRole('heading', { name: 'आजोबाचा हा नोंदवा' })).toBeVisible();
  await expectNoHorizontalOverflow(page);
});

test('today drawer does not overflow at 320x640', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('/');
  await page.getByRole('button', { name: '+ आजची गोष्ट' }).click();
  const drawer = page.getByRole('dialog', { name: 'आजच्या गोष्टी' });
  await expect(drawer).toBeVisible();
  await expect(drawer.getByText('तुमचा आवाज फक्त या फोनवरच जतन होतो.')).toBeVisible();
  await expectNoHorizontalOverflow(page);
});

test('lab does not overflow at 320x640', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('/#/lab');
  await expect(page.getByRole('heading', { name: 'रेकॉर्डिंग · Recordings' })).toBeVisible();
  await expectNoHorizontalOverflow(page);
});
