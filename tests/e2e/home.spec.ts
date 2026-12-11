import { expectNoSeriousAxe } from './axe';
import { expect, test } from './fixture';

test('home screen @smoke', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'निवड' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'सगळं विचारा — सुरू करा' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'पर्याय', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'इतिहास' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'सेटिंग्ज' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'थेट विचारा' })).toBeVisible();
  await expect(page.getByText('संवादासाठी मदत · उपचार नाही')).toBeVisible();
  await expectNoSeriousAxe(page);
});
