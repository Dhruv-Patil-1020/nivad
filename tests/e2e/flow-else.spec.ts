import { expect, test } from '@playwright/test';
import { expectNoMicrophone, startTouch } from './touch';

test('दुसरं काही at item level opens the next page', async ({ page }) => {
  await startTouch(page);
  await page.getByRole('button', { name: 'वापरायची वस्तू' }).click();
  await expect(page.getByRole('button', { name: 'काठी' })).toBeVisible();
  await page.getByRole('button', { name: 'दुसरं काही' }).click();
  await expect(page.getByRole('button', { name: 'रेडिओ' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'काठी' })).toHaveCount(0);
  await expectNoMicrophone(page);
});

test('दुसरं काही at category level opens the panel, and a known category is preselected', async ({ page }) => {
  await startTouch(page);
  await page.getByRole('button', { name: 'दुसरं काही' }).click();
  await expect(page.getByRole('button', { name: 'नवीन वस्तू जोडा' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'पुन्हा सुरू करा' })).toBeVisible();

  await page.goto('/?testTiming=1&mode=touch');
  await page.getByRole('button', { name: 'काय हवंय? — सुरू करा' }).click();
  await page.getByRole('button', { name: 'खाणं-पिणं' }).click();
  await page.getByRole('button', { name: 'दुसरं काही' }).click();
  await page.getByRole('button', { name: 'नवीन वस्तू जोडा' }).click();
  await expect(page.getByRole('heading', { name: 'नवीन वस्तू जोडा' })).toBeVisible();
  await expect(page.getByRole('radio', { name: 'खाणं-पिणं' })).toBeChecked();
  await expectNoMicrophone(page);
});
