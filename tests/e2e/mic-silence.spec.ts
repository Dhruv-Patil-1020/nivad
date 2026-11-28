import { expect, test } from '@playwright/test';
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
      { timeout: 45_000, intervals: [100] },
    )
    .toBeGreaterThan(0);
  expect(sawPossible).toBe(false);
});
