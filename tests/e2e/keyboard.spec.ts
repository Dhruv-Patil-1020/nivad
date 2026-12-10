import { expect, test } from './fixture';
import { startTouch } from './touch';

async function tabTo(page: import('@playwright/test').Page, name: string, timeout = 5_000): Promise<void> {
  const button = page.getByRole('button', { name, exact: true });
  await expect(button).toBeVisible({ timeout });
  await expect(button).toBeEnabled({ timeout });
  for (let step = 0; step < 12; step += 1) {
    if (await button.evaluate((element) => element === document.activeElement)) return;
    await page.keyboard.press('Tab');
  }
  await expect(button).toBeFocused();
}

test('keyboard selects and confirms the touch flow', async ({ page }) => {
  await page.goto('/?testTiming=1&mode=touch');
  await tabTo(page, 'स्पर्शाने सगळं विचारा — सुरू करा');
  await page.keyboard.press('Enter');

  await tabTo(page, 'माझ्या गरजा', 20_000);
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: 'काठी' })).toBeVisible();
  await expect(page.locator('[data-flow-state="possible"]')).toHaveCount(0);

  await tabTo(page, 'काठी');
  await page.keyboard.press(' ');
  await expect(page.locator('[data-flow-state="confirm"]')).toBeVisible();
  await tabTo(page, 'हो — बरोबर');
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-flow-state="result"]')).toBeVisible();
  await expect(page.locator('[data-result="choice"]')).toHaveText('निवड नोंदवली');
  await expect(page.locator('[data-result="affirmed"]')).toHaveText('घरच्यांनी निवडीची खात्री केली');
});

test('escape stops a run and returns home', async ({ page }) => {
  await startTouch(page);
  await expect(page.getByRole('button', { name: 'माझी माणसं', exact: true })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'स्पर्शाने सगळं विचारा — सुरू करा' })).toBeVisible();
  await expect(page.locator('[data-audio-state="playing"]')).toHaveCount(0);
});

test('a real Tab press shows the focus ring on the start button', async ({ page }) => {
  await page.goto('/');
  await tabTo(page, 'मदतीने सगळं विचारा — सुरू करा');
  const ring = await page.getByRole('button', { name: 'मदतीने सगळं विचारा — सुरू करा' }).evaluate((element) => {
    const style = getComputedStyle(element);
    return {
      focusVisible: element.matches(':focus-visible'),
      outlineStyle: style.outlineStyle,
      outlineWidth: Number.parseFloat(style.outlineWidth),
    };
  });
  expect(ring.focusVisible).toBe(true);
  expect(ring.outlineStyle).toBe('solid');
  expect(ring.outlineWidth).toBeGreaterThanOrEqual(3);
});
