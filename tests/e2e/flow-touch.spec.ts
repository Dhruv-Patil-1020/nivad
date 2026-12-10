import { expect, test } from './fixture';
import { expectNoMicrophone, openOffered, startTouch } from './touch';

test('touch flow reaches a confirmed result without the microphone', async ({ page }) => {
  await startTouch(page);
  await expect(page.getByRole('button', { name: 'माझी माणसं', exact: true })).toBeVisible();
  await page.screenshot({ path: 'docs/screenshots/stage3-scanning.png' });
  await openOffered(page, 'माझ्या गरजा');
  await expect(page.getByRole('button', { name: 'काठी' })).toBeVisible();
  // ?testTiming=1 keeps read-back to the 300 ms clip cap. A screenshot of
  // "possible" can outlast that, so the state is logged in the page.
  await page.evaluate(() => {
    const w = window as unknown as { __nivadFlow?: string[] };
    w.__nivadFlow = [];
    const note = () => {
      const value = document.querySelector('.run')?.getAttribute('data-flow-state') ?? '';
      const log = w.__nivadFlow ?? [];
      if (log[log.length - 1] !== value) log.push(value);
      w.__nivadFlow = log;
    };
    note();
    new MutationObserver(note).observe(document.body, {
      subtree: true,
      attributes: true,
      attributeFilter: ['data-flow-state'],
    });
  });
  await page.getByRole('button', { name: 'काठी' }).click();
  await expect(page.locator('[data-flow-state="possible"]')).toBeVisible();
  const readbackSeen = page.waitForFunction(
    () => ((window as unknown as { __nivadFlow?: string[] }).__nivadFlow ?? []).includes('readback'),
    undefined,
    { timeout: 5_000 },
  );
  await page.screenshot({ path: 'docs/screenshots/stage3-possible.png' });
  await readbackSeen;
  const readback = page.locator('[data-flow-state="readback"]');
  if (await readback.isVisible()) {
    await page.screenshot({ path: 'docs/screenshots/stage3-readback.png' });
  }
  await expect(page.locator('.readback-line')).toHaveText('काठी… बरोबर?');
  await expect(page.locator('[data-flow-state="confirm"]')).toBeVisible();
  await expect(page.locator('.readback-line')).toHaveText('काठी… बरोबर?');
  await page.screenshot({ path: 'docs/screenshots/stage3-confirm.png' });
  await page.getByRole('button', { name: 'हो' }).click();
  await expect(page.locator('[data-result="choice"]')).toHaveText('निवड नोंदवली');
  await expect(page.locator('[data-result="affirmed"]')).toHaveText('घरच्यांनी निवडीची खात्री केली');
  await expect(page.locator('.run-copy .stage-label')).toHaveText('काठी');
  await expect(page.locator('[data-flow-state="result"]')).toBeVisible();
  await page.screenshot({ path: 'docs/screenshots/stage3-result.png' });
  await page.getByRole('button', { name: 'झालं' }).click();
  await page.getByRole('button', { name: 'इतिहास' }).click();
  await expect(page.locator('[data-outcome="confirmed"]')).toHaveCount(1);
  await expect(page.locator('[data-outcome="confirmed"]')).toContainText('काठी');
  await expectNoMicrophone(page);
});
