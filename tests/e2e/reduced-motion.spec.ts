import { expect, test } from './fixture';
import { startTouch } from './touch';

test.describe('reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });

  test('listening bars stay still and no ring is drawn', async ({ page }) => {
    await startTouch(page);
    await expect(page.getByText('ऐकतोय…')).toBeVisible();
    await expect(page.locator('.listen-ring')).toHaveCount(0);
    const bars = page.locator('.bed-wave i');
    await expect(bars.first()).toBeVisible();
    const read = () =>
      bars.evaluateAll((nodes) =>
        nodes.map((node) => {
          const style = getComputedStyle(node);
          return { transform: style.transform, animationName: style.animationName, height: node.getBoundingClientRect().height };
        }),
      );
    const first = await read();
    await page.waitForTimeout(400);
    const second = await read();
    expect(second).toEqual(first);
    for (const bar of first) expect(bar.animationName).toBe('none');
    expect(new Set(first.map((bar) => bar.transform)).size).toBeGreaterThan(1);
    await page.screenshot({ path: 'docs/screenshots/reduced-motion-listening.png' });
  });
});
