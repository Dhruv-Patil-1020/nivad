import { expect, test } from './fixture';

test('a denied microphone offers one tap into touch mode @nomic', async ({ page }) => {
  await page.addInitScript(() => {
    const deny = () => Promise.reject(new DOMException('denied', 'NotAllowedError'));
    const fake = {
      getUserMedia: deny,
      enumerateDevices: () => Promise.resolve([]),
    };
    Object.defineProperty(navigator, 'mediaDevices', { configurable: true, get: () => fake });
  });
  await page.goto('/?testTiming=1&mode=voice');
  await page.getByRole('button', { name: 'सगळं विचारा — सुरू करा' }).click();
  await expect(page.getByRole('alert')).toContainText('मायक्रोफोन वापरायची परवानगी नाही');
  await page.getByRole('button', { name: 'स्पर्श वापरा' }).click();
  await expect(page.getByRole('button', { name: 'माझ्या गरजा', exact: true })).toBeVisible({ timeout: 20_000 });
  await page.getByRole('button', { name: 'माझ्या गरजा', exact: true }).click();
  await page.getByRole('button', { name: 'काठी' }).click();
  await expect(page.locator('[data-flow-state="possible"]')).toBeVisible();
});
