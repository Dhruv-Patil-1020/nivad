import { expect, test } from './fixture';

test('today recording saves, survives reload, and a text edit holds the old audio for review', async ({ page }) => {
  await page.goto('/?testTiming=1&mode=touch');
  await page.getByRole('button', { name: '+ आजची गोष्ट', exact: true }).click();
  await page.getByRole('button', { name: 'रेकॉर्ड करा', exact: true }).click();
  const stop = page.getByRole('button', { name: 'थांबवा', exact: true });
  await expect(stop).toBeEnabled({ timeout: 10_000 });
  await stop.click();
  const label = page.getByRole('textbox', { name: 'नाव' });
  await expect(label).toBeVisible();
  await label.fill('पंखा लावा');
  await page.getByRole('button', { name: 'जतन करा' }).click();
  await expect(page.getByRole('button', { name: 'ऐका पंखा लावा' })).toBeVisible();

  await page.reload();
  await page.getByRole('button', { name: '+ आजची गोष्ट', exact: true }).click();
  await expect(page.getByRole('button', { name: 'ऐका पंखा लावा' })).toBeVisible();
  const before = await page.evaluate(async () => {
    const open = indexedDB.open('nivad');
    return new Promise<number>((resolve, reject) => {
      open.onerror = () => reject(open.error);
      open.onsuccess = () => {
        const get = open.result.transaction('todayCards').objectStore('todayCards').getAll();
        get.onsuccess = () => {
          const row = (get.result as { text: string; recording?: Blob }[]).find((card) => card.text === 'पंखा लावा');
          resolve(row?.recording?.size ?? 0);
        };
      };
    });
  });
  expect(before).toBeGreaterThan(0);

  await page.getByRole('button', { name: 'पंखा लावा', exact: true }).click();
  const editor = page.getByRole('textbox', { name: 'नाव' });
  await editor.fill('दिवा लावा');
  await editor.blur();
  await expect(page.getByText('आवाज तपासा · मजकूर बदलला')).toBeVisible();
  const after = await page.evaluate(async () => {
    const open = indexedDB.open('nivad');
    return new Promise<{ text: string; size: number; review: string; spoken: string }>((resolve, reject) => {
      open.onerror = () => reject(open.error);
      open.onsuccess = () => {
        const get = open.result.transaction('todayCards').objectStore('todayCards').getAll();
        get.onsuccess = () => {
          const row = (get.result as { recording?: Blob; recordingReview?: string; recordedText?: string; text: string }[])[0];
          resolve({
            text: row?.text ?? '',
            size: row?.recording?.size ?? 0,
            review: row?.recordingReview ?? '',
            spoken: row?.recordedText ?? '',
          });
        };
      };
    });
  });
  expect(after).toEqual({ text: 'दिवा लावा', size: before, review: 'needs-review', spoken: 'पंखा लावा' });
});
