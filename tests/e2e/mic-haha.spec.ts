import { expect, test } from './fixture';
import { heldConfirmViolations } from '../../src/domain/flow/heldConfirm';
import { disableSavedYamnet } from './voice';

async function confirmedCount(page: import('@playwright/test').Page): Promise<number> {
  return page.evaluate(async () => {
    const rows = await new Promise<Array<{ outcome?: string }>>((resolve, reject) => {
      const open = indexedDB.open('nivad');
      open.onerror = () => reject(open.error);
      open.onsuccess = () => {
        const get = open.result.transaction('selections', 'readonly').objectStore('selections').getAll();
        get.onerror = () => reject(get.error);
        get.onsuccess = () => resolve(get.result as Array<{ outcome?: string }>);
      };
    });
    return rows.filter((row) => row.outcome === 'confirmed').length;
  });
}

test('looping हा stays unresolved on confirm until one caregiver हो @haha', async ({ page }) => {
  test.setTimeout(45_000);
  await page.goto('/?testTiming=1&mode=voice');
  await disableSavedYamnet(page);
  await page.reload();
  await page.getByRole('button', { name: 'माझ्या गरजा', exact: true }).click();
  await expect(page.locator('[data-flow-state="confirm"]')).toBeVisible({ timeout: 15_000 });
  const started = await page.evaluate(() => {
    const host = window as unknown as { auditBad: string[]; auditObserver: MutationObserver };
    host.auditBad = [];
    const capture = () => {
      const root = document.querySelector('[data-flow-state]');
      const state = root?.getAttribute('data-flow-state') ?? 'missing';
      if (state !== 'confirm' || document.body.innerText.includes('दुसरा हा: नाकारलं')) host.auditBad.push(state);
    };
    host.auditObserver = new MutationObserver(capture);
    host.auditObserver.observe(document.body, { childList: true, subtree: true, attributes: true, characterData: true });
    capture();
    return performance.now();
  });
  await page.waitForTimeout(7_000);
  const scan = await page.evaluate((mark) => {
    const host = window as unknown as { auditBad: string[]; auditObserver: MutationObserver };
    host.auditObserver.disconnect();
    return { ms: Math.round(performance.now() - mark), bad: host.auditBad };
  }, started);
  expect(scan.ms).toBeGreaterThanOrEqual(7_000);
  const confirmedBefore = await confirmedCount(page);
  const stopReachable = await page.getByRole('button', { name: 'थांबा' }).isVisible();
  await expect(page.locator('[data-flow-state="result"]')).toHaveCount(0);
  await page.getByRole('button', { name: 'हो — बरोबर', exact: true }).click({ clickCount: 2 });
  await expect(page.locator('[data-layer="confirmed"]')).toBeVisible({ timeout: 8_000 });
  await expect(page.locator('[data-result="choice"]')).toHaveText('निवड नोंदवली');
  await expect(page.locator('[data-result="affirmed"]')).toHaveCount(1);
  const confirmedAfter = await confirmedCount(page);
  expect(
    heldConfirmViolations({
      stayedOnConfirm: scan.bad.length === 0,
      scolding: scan.bad.length,
      autoConfirmed: confirmedBefore > 0 || scan.bad.includes('result'),
      confirmedBefore,
      stopReachable,
      confirmedAfter,
    }),
  ).toEqual([]);
});
