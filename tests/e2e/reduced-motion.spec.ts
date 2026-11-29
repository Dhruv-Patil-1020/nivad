import { expect, test } from './fixture';
import { startTouch } from './touch';

test.describe('reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });

  test('listening ring stays a static double ring', async ({ page }) => {
    await startTouch(page);
    const ring = page.locator('.listen-ring');
    await expect(ring).toBeVisible();
    await expect(page.getByText('ऐकतोय…')).toBeVisible();
    const motion = await ring.evaluate((element) => {
      const style = getComputedStyle(element);
      const after = getComputedStyle(element, '::after');
      return {
        animationName: style.animationName,
        borderWidth: after.borderTopWidth,
        content: after.content,
      };
    });
    expect(motion.animationName).toBe('none');
    expect(motion.content).not.toBe('none');
    expect(Number.parseFloat(motion.borderWidth)).toBeGreaterThan(0);
    await page.screenshot({ path: 'docs/screenshots/reduced-motion-listening.png' });
  });
});
