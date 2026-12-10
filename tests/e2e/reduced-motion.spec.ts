import { expect, test } from './fixture';
import { startTouch } from './touch';

test.describe('reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });

  test('touch status stays still with no microphone bars or ring', async ({ page }) => {
    await startTouch(page);
    await expect(page.getByText('स्पर्श करून निवडा')).toBeVisible();
    await expect(page.locator('.listen-ring')).toHaveCount(0);
    await expect(page.locator('.bed-wave i, .mic-meter')).toHaveCount(0);
    const pill = page.locator('.status-pill');
    await expect(pill).toHaveCSS('animation-name', 'none');
    await expect(pill).toHaveCSS('transform', 'none');
    const first = await pill.boundingBox();
    await page.waitForTimeout(400);
    expect(await pill.boundingBox()).toEqual(first);
    await expect(page.locator('.bed-wave i, .mic-meter')).toHaveCount(0);
    await page.screenshot({ path: 'docs/screenshots/reduced-motion-listening.png' });
  });
});
