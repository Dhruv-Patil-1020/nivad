import type { Page } from '@playwright/test';
import { expect, test } from './fixture';
import { startTouch } from './touch';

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
    const label = document.querySelector('.stage-label');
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

function expectedFrame(width: number, height: number): number {
  if (height < 500) return height - 48 - 32;
  if (width >= 1024 && width > height) return height - 48 - 48;
  if (width >= 768 && height >= width) return Math.min(640, Math.max(320, height * 0.48));
  return Math.min(520, Math.max(200, height * 0.42));
}

for (const viewport of viewports) {
  test(`communicate layout ${viewport.width}x${viewport.height}`, async ({ page }) => {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await startTouch(page);
    const option = page.getByRole('button', { name: 'वापरायची वस्तू' });
    await expect(option).toBeVisible();
    await expect(page.locator('[data-flow-state="scan.listening"]')).toBeVisible();
    await expect(page.getByText('ऐकतोय…')).toBeVisible();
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
    expect(scan.label.startsWith('वापरायची वस्तू'), scan.label).toBe(true);
    expect(scan.labelClipped, scan.label).toBe(false);
    expect(scan.fixedCoversFocus, 'fixed bar covers the focused stage').toBe(false);
    expect(scan.buttonHeights.length).toBeGreaterThan(0);
    const minButton = viewport.height < 500 ? 72 : 96;
    for (const buttonHeight of scan.buttonHeights) {
      expect(buttonHeight).toBeGreaterThanOrEqual(minButton - 0.5);
    }
    const frame = expectedFrame(viewport.width, viewport.height);
    expect(Math.abs(scan.frameHeight - frame)).toBeLessThanOrEqual(4);
    if (viewport.row === 'phone-portrait' || viewport.row === 'tablet-portrait') {
      expect(scan.controlsPosition).toBe('fixed');
      expect(scan.controlsTop).toBeGreaterThanOrEqual(scan.stageBottom - 1);
    } else {
      expect(scan.controlsPosition).toBe('static');
      expect(scan.controlsLeft).toBeGreaterThanOrEqual(scan.stageRight - 1);
    }
    expect(scan.outlineStyle).not.toBe('none');
    expect(Number.parseFloat(scan.outlineWidth)).toBeGreaterThanOrEqual(3);

    await option.click();
    await page.getByRole('button', { name: 'काठी' }).click();
    await expect(page.locator('[data-flow-state="confirm"]')).toBeVisible();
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
    const names = ['नाही', 'हो', 'थांबा'];
    for (const name of names) {
      const box = await page.getByRole('button', { name }).boundingBox();
      expect(box?.height ?? 0).toBeGreaterThanOrEqual(minButton - 0.5);
    }
    if (viewport.row === 'phone-portrait' || viewport.row === 'tablet-portrait') {
      const boxes = [];
      for (const name of names) boxes.push(await page.getByRole('button', { name }).boundingBox());
      const tops = boxes.map((box) => box?.y ?? 0);
      expect(Math.max(...tops) - Math.min(...tops)).toBeLessThanOrEqual(4);
    } else {
      const boxes = [];
      for (const name of names) boxes.push(await page.getByRole('button', { name }).boundingBox());
      const ys = boxes.map((box) => box?.y ?? 0);
      expect(ys[1]).toBeGreaterThan(ys[0]);
      expect(ys[2]).toBeGreaterThan(ys[1]);
    }
  });
}
