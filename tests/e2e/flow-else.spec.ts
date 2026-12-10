import { expect, test } from './fixture';
import { expectNoMicrophone, openOffered, startTouch } from './touch';

test('दुसरं काही at item level opens the next page', async ({ page }) => {
  await startTouch(page);
  await openOffered(page, 'माझ्या गरजा');
  await expect(page.getByRole('button', { name: 'काठी' })).toBeVisible();
  await page.getByRole('button', { name: 'दुसरं काही' }).click();
  await expect(page.getByRole('button', { name: 'जेवण' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'काठी' })).toHaveCount(0);
  await expectNoMicrophone(page);
});

test('दुसरं काही at category level opens the panel, and a known category is preselected', async ({ page }) => {
  await startTouch(page);
  await page.getByRole('button', { name: 'दुसरं काही' }).click();
  await expect(page.getByRole('button', { name: 'नवीन वस्तू जोडा' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'पुन्हा सुरू करा' })).toBeVisible();

  await page.goto('/?testTiming=1&mode=touch');
  await page.getByRole('button', { name: 'माझ्या गरजा', exact: true }).click();
  const next = page.getByRole('button', { name: 'दुसरं काही', exact: true });
  for (const firstItem of ['काठी', 'जेवण', 'रुमाल']) {
    await expect(page.getByRole('button', { name: firstItem, exact: true })).toBeVisible();
    await next.click();
  }
  await page.getByRole('button', { name: 'नवीन वस्तू जोडा' }).click();
  await expect(page.getByRole('heading', { name: 'नवीन वस्तू जोडा' })).toBeVisible();
  await expect(page.getByRole('radio', { name: 'माझ्या गरजा' })).toBeChecked();
  await expectNoMicrophone(page);
});
