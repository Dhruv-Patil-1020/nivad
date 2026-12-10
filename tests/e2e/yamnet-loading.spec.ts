import { expect, test } from './fixture';
import { expectNoSeriousAxe } from './axe';

const loadingLine = 'आवाज गाळणी तयार होत आहे… तोपर्यंत स्पर्शाने निवडता येईल';

async function visibleHeight(locator: import('@playwright/test').Locator): Promise<number> {
  return locator.evaluate((el) => {
    const rect = el.getBoundingClientRect();
    let top = rect.top;
    let bottom = rect.bottom;
    let node: HTMLElement | null = el as HTMLElement;
    while (node) {
      const style = getComputedStyle(node);
      if (style.overflow !== 'visible') {
        const parent = node.getBoundingClientRect();
        top = Math.max(top, parent.top);
        bottom = Math.min(bottom, parent.bottom);
      }
      node = node.parentElement;
    }
    top = Math.max(top, 0);
    bottom = Math.min(bottom, window.innerHeight);
    return bottom - top;
  });
}

test('a slow noise-model file shows the Marathi loading line without blocking touch', async ({ page }) => {
  test.setTimeout(90_000);
  let release = () => {};
  const gate = new Promise<void>((resolve) => {
    release = () => resolve();
  });
  await page.route('**/models/yamnet/yamnet.tflite', async (route) => {
    await gate;
    await route.continue();
  });
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('/?testTiming=1&mode=voice&cascade=1');
  await page.getByRole('button', { name: 'सगळं विचारा — सुरू करा' }).click();

  const line = page.locator('.yamnet-loading');
  await expect(line).toBeVisible({ timeout: 15_000 });
  await expect(line).toHaveAttribute('role', 'status');
  await expect(line).toHaveAttribute('aria-live', 'polite');
  await expect(line).toHaveText(loadingLine);
  const stage = page.locator('.run-stage');
  await expect(stage).toBeVisible();
  expect(await visibleHeight(stage)).toBeGreaterThanOrEqual(120);
  await expectNoSeriousAxe(page);

  await page.getByRole('button', { name: 'माझ्या गरजा', exact: true }).click();
  await expect(page.getByRole('button', { name: 'काठी' })).toBeVisible({ timeout: 15_000 });
  await expect(line).toBeVisible();
  await expect(page.locator('[data-flow-state="confirm"]')).toHaveCount(0);
  await expect(page.locator('[data-flow-state="result"]')).toHaveCount(0);

  release();
  await expect(line).toHaveCount(0, { timeout: 30_000 });
  await page.getByRole('button', { name: 'काठी' }).click();
  await expect(page.locator('[data-flow-state="confirm"]')).toBeVisible({ timeout: 15_000 });
  await expect(page.locator('[data-flow-state="result"]')).toHaveCount(0);
  await page.getByRole('button', { name: 'हो' }).click();
  await expect(page.locator('[data-flow-state="result"]')).toBeVisible({ timeout: 15_000 });
  await expect(page.locator('[data-result="choice"]')).toHaveText('निवड नोंदवली');
  await expect(page.locator('[data-result="affirmed"]')).toHaveText('घरच्यांनी निवडीची खात्री केली');
});
