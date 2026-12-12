import { expect, test } from './fixture';
import { startVoice } from './voice';

test('silence runs to paused with no possible selection @silence', async ({ page }) => {
  test.setTimeout(60_000);
  let sawPossible = false;
  await startVoice(page);
  await expect
    .poll(
      async () => {
        if ((await page.locator('[data-flow-state="possible"]').count()) > 0) sawPossible = true;
        return page.locator('[data-flow-state="paused"]').count();
      },
      { timeout: 55_000, intervals: [100] },
    )
    .toBeGreaterThan(0);
  expect(sawPossible).toBe(false);
});

test('two silent passes through household items end at the caregiver checkpoint', async ({ page }) => {
  test.setTimeout(65_000);
  await page.goto('/?testTiming=1&mode=voice&audioDebug=1');
  await page.getByRole('button', { name: 'घरच्या गोष्टी', exact: true }).click();
  const checkpoint = page.locator('[data-flow-state="categoryExhausted"]');
  await expect(checkpoint).toBeVisible({ timeout: 55_000 });
  await expect(checkpoint.getByRole('listitem')).toHaveCount(5);
  await expect(checkpoint.getByTestId('trace-summary')).toContainText('partner 0 · voice 1');
  await expect(checkpoint.getByTestId('trace-summary')).toContainText('अपूर्ण 1');
  await checkpoint.getByRole('button', { name: 'थांबा', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'निवड' })).toBeVisible();
});
