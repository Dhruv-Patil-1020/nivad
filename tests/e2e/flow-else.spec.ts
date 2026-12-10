import { expect, test } from './fixture';
import { expectNoMicrophone, openOffered, startTouch } from './touch';

test('touch shows every item in the category, then दुसरं काही opens the panel', async ({ page }) => {
  await startTouch(page);
  await openOffered(page, 'माझ्या गरजा');
  await expect(page.getByRole('button', { name: 'काठी' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'जेवण' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'रुमाल' })).toBeVisible();
  await page.getByRole('button', { name: 'दुसरं काही' }).click();
  await expect(page.getByRole('button', { name: 'नवीन वस्तू जोडा' })).toBeVisible();
  await expectNoMicrophone(page);
});

test('दुसरं काही at category level opens the panel, and a known category is preselected', async ({ page }) => {
  await startTouch(page);
  await page.getByRole('button', { name: 'दुसरं काही' }).click();
  await expect(page.getByRole('button', { name: 'नवीन वस्तू जोडा' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'पुन्हा सुरू करा' })).toBeVisible();

  await page.goto('/?testTiming=1&mode=touch');
  await page.getByRole('button', { name: 'माझ्या गरजा', exact: true }).click();
  for (const name of ['काठी', 'जेवण', 'रुमाल']) {
    await expect(page.getByRole('button', { name, exact: true })).toBeVisible();
  }
  await page.getByRole('button', { name: 'दुसरं काही', exact: true }).click();
  await page.getByRole('button', { name: 'नवीन वस्तू जोडा' }).click();
  await expect(page.getByRole('heading', { name: 'नवीन वस्तू जोडा' })).toBeVisible();
  await expect(page.getByRole('radio', { name: 'माझ्या गरजा' })).toBeChecked();
  await expectNoMicrophone(page);
});
