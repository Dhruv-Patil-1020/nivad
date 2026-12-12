import { expect, test } from './fixture';

test('fresh load is Marathi and index.html blocks auto-translate', async ({ page }) => {
  await page.setViewportSize({ width: 412, height: 915 });
  await page.goto('/');

  await expect(page.locator('html')).toHaveAttribute('translate', 'no');
  await expect(page.locator('meta[name="google"]')).toHaveAttribute('content', 'notranslate');
  await expect(page.getByRole('heading', { name: 'निवड' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'मदतीने सगळं विचारा — सुरू करा' })).toBeVisible();

  const toggle = page.getByRole('radiogroup', { name: 'भाषा' });
  await expect(toggle.getByRole('radio', { name: 'मराठी' })).toHaveAttribute('aria-checked', 'true');
  await expect(toggle.getByRole('radio', { name: 'English' })).toHaveAttribute('aria-checked', 'false');
  await expect(page.getByTestId('voice-lang-cue')).toHaveCount(0);

  const widths = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  expect(widths.scrollWidth).toBeLessThanOrEqual(widths.innerWidth);
});

test('tapping English switches the Home UI and persists across reload', async ({ page }) => {
  await page.setViewportSize({ width: 412, height: 915 });
  await page.goto('/');
  await page.getByRole('radio', { name: 'English' }).click();

  await expect(page.getByRole('heading', { name: 'Nivad' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Start with Partner' })).toBeVisible();
  await expect(page.getByTestId('voice-lang-cue')).toHaveText('Voice: मराठी');
  await expect(page.getByRole('radiogroup', { name: 'Display language' })).toBeVisible();

  await page.reload();
  await expect(page.getByRole('heading', { name: 'Nivad' })).toBeVisible();
  await expect(page.getByRole('radio', { name: 'English' })).toHaveAttribute('aria-checked', 'true');
  await expect(page.getByTestId('voice-lang-cue')).toHaveText('Voice: मराठी');

  const widths = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  expect(widths.scrollWidth).toBeLessThanOrEqual(widths.innerWidth);
});

test('Voice mode shows the mic preset in Marathi and in English', async ({ page }) => {
  await page.setViewportSize({ width: 412, height: 915 });
  await page.goto('/');
  await page.getByRole('button', { name: 'सेटिंग्ज' }).click();
  await expect(page.getByRole('heading', { level: 2, name: 'सेटिंग्ज' })).toBeVisible();

  const voiceMr = page.locator('label.option-radio').filter({ hasText: 'आवाजाने निवड — खात्री घरच्यांकडून' });
  await voiceMr.evaluate((el) => el.scrollIntoView({ block: 'center', inline: 'nearest' }));
  await voiceMr.click();
  const micMr = page.getByRole('radiogroup', { name: 'मायक्रोफोन सेटिंग' });
  await expect(micMr.getByText('शांत खोली (डिफॉल्ट)', { exact: true })).toBeVisible();
  await expect(micMr.getByText('जवळचा माईक', { exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'मागे', exact: true }).click();
  await page.getByRole('radio', { name: 'English' }).click();
  await page.getByRole('button', { name: 'Settings' }).click();
  await expect(page.getByRole('heading', { level: 2, name: 'Settings' })).toBeVisible();
  const micEn = page.getByRole('radiogroup', { name: 'Microphone preset' });
  await micEn.evaluate((el) => el.scrollIntoView({ block: 'center', inline: 'nearest' }));
  await expect(micEn.getByText('Quiet room (default)', { exact: true })).toBeVisible();
  await expect(micEn.getByText('Close mic', { exact: true })).toBeVisible();
});

test('the language pill stays off the English confirmation screen', async ({ page }) => {
  await page.setViewportSize({ width: 412, height: 915 });
  await page.goto('/?testTiming=1&mode=touch');
  await page.getByRole('radio', { name: 'English' }).click();
  await page.getByRole('button', { name: 'Start with Touch' }).click();
  await page.getByRole('button', { name: 'My needs', exact: true }).click();
  await page.getByRole('button', { name: 'Walking stick' }).click();
  await expect(page.locator('[data-flow-state="confirm"]')).toBeVisible();
  await expect(page.getByRole('radiogroup', { name: 'Display language' })).toHaveCount(0);
  await expect(page.getByRole('radiogroup', { name: 'भाषा' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Yes — Correct', exact: true })).toBeVisible();
});
