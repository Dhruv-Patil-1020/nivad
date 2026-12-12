import type { Page } from '@playwright/test';
import { expectNoAxeRules, expectNoSeriousAxe } from './axe';

const runLandmarks = ['landmark-one-main', 'page-has-heading-one', 'region'];
import { expect, test } from './fixture';
import { startTouch } from './touch';

test('home has no serious axe violations', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'निवड' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'सगळं विचारा — सुरू करा' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'पर्याय', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'इतिहास' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'सेटिंग्ज' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'थेट विचारा' })).toBeVisible();
  await expect(page.getByText('संवादासाठी मदत · उपचार नाही')).toBeVisible();
  await expectNoSeriousAxe(page);
});

test('communicate scanning has no serious axe violations', async ({ page }) => {
  await startTouch(page);
  await expect(page.getByRole('button', { name: 'माझी माणसं', exact: true })).toBeVisible();
  await expect(page.locator('[data-flow-state="scan.speaking"], [data-flow-state="scan.listening"]')).toBeVisible();
  await expectNoSeriousAxe(page);
  await expectNoAxeRules(page, runLandmarks);
});

test('communicate confirm has no serious axe violations', async ({ page }) => {
  await startTouch(page);
  const needs = page.getByRole('button', { name: 'माझ्या गरजा', exact: true });
  await expect(needs).toBeVisible({ timeout: 20_000 });
  await needs.click();
  await page.getByRole('button', { name: 'काठी' }).click();
  await expect(page.locator('[data-flow-state="confirm"]')).toBeVisible();
  await expectNoSeriousAxe(page);
  await expectNoAxeRules(page, runLandmarks);
});

test('result has no serious axe violations', async ({ page }) => {
  await startTouch(page);
  const needs = page.getByRole('button', { name: 'माझ्या गरजा', exact: true });
  await expect(needs).toBeVisible({ timeout: 20_000 });
  await needs.click();
  await page.getByRole('button', { name: 'काठी' }).click();
  await expect(page.locator('[data-flow-state="confirm"]')).toBeVisible();
  await page.getByRole('button', { name: 'हो' }).click();
  await expect(page.locator('[data-flow-state="result"]')).toBeVisible();
  await expectNoSeriousAxe(page);
  await expectNoAxeRules(page, runLandmarks);
});

test('inventory has no serious axe violations', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'पर्याय', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'माझ्या गरजा' })).toBeVisible();
  await expectNoSeriousAxe(page);
});

test('item editor has no serious axe violations', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'पर्याय', exact: true }).click();
  await page.getByRole('button', { name: '+ नवीन वस्तू' }).click();
  await expect(page.getByRole('textbox', { name: 'नाव (मराठीत)' })).toBeVisible();
  await expectNoSeriousAxe(page);
});

test('calibration has no serious axe violations', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'आवाजाने निवड' }).click();
  await expect(page.getByRole('button', { name: 'आवाजाने निवड' })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'सेटिंग्ज' }).click();
  await page.getByRole('button', { name: 'पुन्हा कॅलिब्रेट करा' }).click();
  await expect(page.getByRole('heading', { name: '३ सेकंद शांत राहा' })).toBeVisible();
  await expectNoSeriousAxe(page);
});

test('settings has no serious axe violations', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'सेटिंग्ज' }).click();
  await expect(page.getByRole('heading', { name: 'सेटिंग्ज' })).toBeVisible();
  await expectNoSeriousAxe(page);
});

async function expectNoHorizontalOverflow(page: Page): Promise<void> {
  const widths = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  expect(widths.scrollWidth, `horizontal ${widths.scrollWidth} > ${widths.innerWidth}`).toBeLessThanOrEqual(
    widths.innerWidth,
  );
}

test('history has no serious axe violations at 320×640', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('/');
  await page.getByRole('button', { name: 'इतिहास' }).click();
  await expect(page.getByRole('heading', { name: 'आजच्या निवडी' })).toBeVisible();
  await expectNoSeriousAxe(page);
  await expectNoHorizontalOverflow(page);
});

test('enrollment has no serious axe violations at 320×640', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('/');
  await page.getByRole('button', { name: 'आवाजाने निवड' }).click();
  await expect(page.getByRole('button', { name: 'आवाजाने निवड' })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: '५ हा नोंदवा' }).click();
  await expect(page.getByRole('heading', { name: 'आजोबाचा हा नोंदवा' })).toBeVisible();
  await expectNoSeriousAxe(page);
  await expectNoHorizontalOverflow(page);
});

test('today drawer has no serious axe violations at 320×640', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('/');
  await page.getByRole('button', { name: '+ आजची गोष्ट' }).click();
  const drawer = page.getByRole('dialog', { name: 'आजच्या गोष्टी' });
  await expect(drawer).toBeVisible();
  await expect(drawer.getByText('तुमचा आवाज फक्त या फोनवरच जतन होतो.')).toBeVisible();
  await expect(drawer.getByText(/Wispr/)).toHaveCount(0);
  await expectNoSeriousAxe(page);
  await expectNoHorizontalOverflow(page);
});

test('lab has no serious axe violations at 320×640', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('/#/lab');
  await expect(page.getByRole('heading', { name: 'रेकॉर्डिंग · Recordings' })).toBeVisible();
  await expectNoSeriousAxe(page);
  await expectNoHorizontalOverflow(page);
});
