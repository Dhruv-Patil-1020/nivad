import { expect, test } from './fixture';
import { expectNoMicrophone, watchMicrophone } from './touch';

test('partner scan moves only when the caregiver asks and does not use the microphone', async ({ page }) => {
  await watchMicrophone(page);
  await page.goto('/?testTiming=1&mode=partner');
  await page.getByRole('button', { name: 'सगळं विचारा — सुरू करा' }).click();
  await expect(page.locator('[data-access="partner"]')).toBeVisible();
  await expect(page.getByRole('button', { name: 'ही निवड आहे' })).toBeVisible();
  const first = page.locator('.stage-label');
  await expect(first).toHaveText('माझी माणसं');
  await page.getByRole('button', { name: 'पुढचा पर्याय' }).click();
  await expect(first).not.toHaveText('माझी माणसं');
  await page.getByRole('button', { name: 'मागे', exact: true }).click();
  await expect(first).toHaveText('माझी माणसं');
  await page.getByRole('button', { name: 'थांबा' }).click();
  await expect(page.getByRole('button', { name: 'सगळं विचारा — सुरू करा' })).toBeVisible();
  await expectNoMicrophone(page);
});

test('level 2 grandson phrase confirms with caregiver provenance', async ({ page }) => {
  await page.goto('/?testTiming=1&mode=partner');
  await page.getByRole('button', { name: /माझी माणसं/ }).click();
  const phrase = page.locator('.stage-label');
  for (const label of ['मला माझ्या मुलाशी बोलायचंय.', 'मला माझ्या मुलीशी बोलायचंय.', 'सून', 'थोडं माझ्याजवळ बसा', 'मला नातवाशी बोलायचंय.']) {
    await expect(phrase).toHaveText(label);
    if (label !== 'मला नातवाशी बोलायचंय.') await page.getByRole('button', { name: 'पुढचा पर्याय' }).click();
  }
  await page.getByRole('button', { name: 'ही निवड आहे' }).click();
  await expect(page.locator('[data-flow-state="confirm"]')).toBeVisible();
  await page.getByRole('button', { name: 'हो' }).click();
  await expect(page.locator('.stage-label')).toHaveText('मला नातवाशी बोलायचंय.');
  await expect(page.locator('[data-result="affirmed"]')).toHaveText('मदतीने नोंदवलं');
  await page.getByRole('button', { name: 'झालं' }).click();
  await page.getByRole('button', { name: 'इतिहास' }).click();
  await expect(page.locator('[data-outcome="confirmed"]')).toContainText('मला नातवाशी बोलायचंय.');
  await expect(page.locator('[data-outcome="confirmed"]')).toContainText('मदतीने नोंदवलं');
});

test('daily decision none does not confirm a preference', async ({ page }) => {
  await page.goto('/?testTiming=1&mode=partner');
  await page.getByRole('button', { name: 'आज संध्याकाळी काय करूया?' }).click();
  const phrase = page.locator('.stage-label');
  await expect(phrase).toHaveText('रेडिओ');
  await page.getByRole('button', { name: 'पुढचा पर्याय' }).click();
  await expect(phrase).toHaveText('झोपायचंय');
  await page.getByRole('button', { name: 'पुढचा पर्याय' }).click();
  await expect(phrase).toHaveText('यापैकी काही नाही');
  await page.getByRole('button', { name: 'ही निवड आहे' }).click();
  await expect(page.locator('[data-flow-state="result"]')).toHaveCount(0);
  await expect(page.locator('[data-flow-state="somethingElse"]')).toBeVisible();
});
