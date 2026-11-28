import { expect, test } from '@playwright/test';

test('fake capture changes the live dBFS when the burst plays', async ({ page }) => {
  await page.goto('/?micdebug=1');
  await page.getByRole('button', { name: 'मायक्रोफोन सुरू करा' }).click();
  await page.waitForFunction(
    () => ((window as unknown as { __nivadLevels?: unknown[] }).__nivadLevels?.length ?? 0) > 20,
    undefined,
    { timeout: 5000 },
  );
  await page.waitForTimeout(3200);
  const summary = await page.evaluate(() => {
    const levels = (window as unknown as { __nivadLevels?: { t: number; db: number }[] }).__nivadLevels ?? [];
    const quiet = levels.filter((frame) => frame.t >= 200 && frame.t < 1200);
    const loud = levels.filter((frame) => frame.t >= 1700 && frame.t < 2500);
    const max = (frames: { db: number }[]) => frames.reduce((best, frame) => Math.max(best, frame.db), -200);
    return {
      count: levels.length,
      quietCount: quiet.length,
      loudCount: loud.length,
      maxQuiet: max(quiet),
      maxLoud: max(loud),
      first: levels[0]?.db ?? null,
      peak: max(levels),
    };
  });
  console.log(JSON.stringify(summary));
  expect(summary.quietCount).toBeGreaterThan(5);
  expect(summary.loudCount).toBeGreaterThan(5);
  expect(summary.maxLoud).toBeGreaterThan(summary.maxQuiet + 6);
});
