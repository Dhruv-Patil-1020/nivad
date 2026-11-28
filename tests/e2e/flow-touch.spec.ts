import { expect, test } from '@playwright/test';
import { expectNoMicrophone, startTouch } from './touch';

test('touch flow reaches a confirmed result without the microphone', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));

  await startTouch(page);
  await expect(page.getByRole('button', { name: 'वापरायची वस्तू' })).toBeVisible();
  await page.screenshot({ path: 'docs/screenshots/stage3-scanning.png' });
  await page.getByRole('button', { name: 'वापरायची वस्तू' }).click();
  await page.getByRole('button', { name: 'काठी' }).click();
  await expect(page.locator('[data-flow-state="possible"]')).toBeVisible();
  await page.screenshot({ path: 'docs/screenshots/stage3-possible.png' });
  await expect(page.locator('[data-flow-state="readback"]')).toBeVisible();
  await page.screenshot({ path: 'docs/screenshots/stage3-readback.png' });
  await expect(page.locator('.readback-line')).toHaveText('काठी… बरोबर?');
  await expect(page.locator('[data-flow-state="confirm"]')).toBeVisible();
  await expect(page.locator('.readback-line')).toHaveText('काठी… बरोबर?');
  await page.screenshot({ path: 'docs/screenshots/stage3-confirm.png' });
  await page.getByRole('button', { name: 'हो' }).click();
  await expect(page.locator('.result-line')).toHaveText('आबांनी हे निवडलं');
  await expect(page.locator('.run-copy .stage-label')).toHaveText('काठी');
  await expect(page.locator('[data-flow-state="result"]')).toBeVisible();
  await page.screenshot({ path: 'docs/screenshots/stage3-result.png' });
  await page.getByRole('button', { name: 'झालं' }).click();
  await page.getByRole('button', { name: 'इतिहास' }).click();
  await expect(page.locator('[data-outcome="confirmed"]')).toHaveCount(1);
  await expect(page.locator('[data-outcome="confirmed"]')).toContainText('काठी');
  await expectNoMicrophone(page);
  expect(errors).toEqual([]);
});
