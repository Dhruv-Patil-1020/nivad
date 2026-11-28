import { readFileSync } from 'node:fs';
import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';

const objectPhoto = path.join(process.cwd(), 'tests/fixtures/images/test-object.jpg');
const widePhoto = path.join(process.cwd(), 'tests/fixtures/images/wide-exif.jpg');

async function storedItem(page: Page, label: string) {
  return page.evaluate(async (labelMr) => {
    const database = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('nivad');
      request.onerror = () => reject(request.error);
      request.onsuccess = () => resolve(request.result);
    });
    const rows = await new Promise<
      Array<{ labelMr: string; photo?: Blob; recording?: Blob; recordingMime?: string }>
    >((resolve, reject) => {
      const request = database.transaction('items').objectStore('items').getAll();
      request.onerror = () => reject(request.error);
      request.onsuccess = () => resolve(request.result);
    });
    database.close();
    const item = rows.find((row) => row.labelMr === labelMr);
    if (!item) return null;
    let photo: { type: string; width: number; height: number; commentLeft: boolean } | null = null;
    if (item.photo) {
      const bytes = new Uint8Array(await item.photo.arrayBuffer());
      let ascii = '';
      for (const byte of bytes) ascii += String.fromCharCode(byte);
      const bitmap = await createImageBitmap(item.photo);
      photo = {
        type: item.photo.type,
        width: bitmap.width,
        height: bitmap.height,
        commentLeft: ascii.includes('NIVAD_EXIF_SHOULD_DROP'),
      };
      bitmap.close();
    }
    return {
      photo,
      recordingMime: item.recordingMime ?? '',
      recordingBytes: item.recording?.size ?? 0,
    };
  }, label);
}

test('add, reload, edit, and delete an item with a photo', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => {
    errors.push(error.message);
  });

  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/');
  await page.getByRole('button', { name: 'वस्तू' }).click();
  await expect(page.getByRole('heading', { name: 'वापरायची वस्तू' })).toBeVisible();
  await page.getByRole('button', { name: '+ नवीन वस्तू' }).click();

  const camera = page.locator('input[type="file"][capture="environment"]');
  await expect(camera).toHaveCount(1);
  await expect(camera).toHaveAttribute('accept', 'image/*');
  await page.locator('input[type="file"]:not([capture])').setInputFiles(objectPhoto);
  await expect(page.getByRole('img', { name: 'फोटो पूर्वावलोकन' })).toBeVisible();
  await page.getByRole('textbox', { name: 'नाव (मराठीत)' }).fill('छत्री');
  await page.locator('label', { hasText: 'वापरायची वस्तू' }).click();
  await page.screenshot({ path: 'docs/screenshots/stage2-editor.png', fullPage: true });
  await page.getByRole('button', { name: 'जतन करा' }).click();

  const row = page.getByRole('listitem').filter({ hasText: 'छत्री' });
  await expect(row.locator('img')).toBeVisible();
  await page.reload();
  await page.getByRole('button', { name: 'वस्तू' }).click();
  const image = page.getByRole('listitem').filter({ hasText: 'छत्री' }).locator('img');
  await expect(image).toBeVisible();
  await expect
    .poll(async () => image.evaluate((element: HTMLImageElement) => element.naturalWidth))
    .toBeGreaterThan(0);
  await page.screenshot({ path: 'docs/screenshots/stage2-inventory.png', fullPage: true });

  const saved = await storedItem(page, 'छत्री');
  expect(saved?.photo?.type).toBe('image/jpeg');
  expect(saved?.photo?.width).toBeLessThanOrEqual(1024);
  expect(saved?.photo?.height).toBeLessThanOrEqual(1024);

  await page.setViewportSize({ width: 320, height: 640 });
  const overflows = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
  );
  expect(overflows).toBe(false);
  await page.setViewportSize({ width: 1280, height: 900 });

  await page.getByRole('button', { name: 'बदला छत्री' }).click();
  await page.getByRole('textbox', { name: 'नाव (मराठीत)' }).fill('मोठी छत्री');
  await page.getByRole('button', { name: 'जतन करा' }).click();
  await expect(page.getByText('मोठी छत्री')).toBeVisible();

  await page.getByRole('button', { name: 'बदला मोठी छत्री' }).click();
  await page.getByRole('button', { name: 'काढून टाका' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: 'काढून टाका' }).click();
  await expect(page.getByText('मोठी छत्री')).toHaveCount(0);
  await expect(page.getByText('काठी')).toBeVisible();
  expect(errors).toEqual([]);
});

test('a wide photo is stored as a jpeg no wider than 1024 and without the source comment', async ({ page }) => {
  expect(readFileSync(widePhoto).includes(Buffer.from('NIVAD_EXIF_SHOULD_DROP'))).toBe(true);
  await page.goto('/');
  await page.getByRole('button', { name: 'वस्तू' }).click();
  await page.getByRole('button', { name: '+ नवीन वस्तू' }).click();
  await page.locator('input[type="file"]:not([capture])').setInputFiles(widePhoto);
  await expect(page.getByRole('img', { name: 'फोटो पूर्वावलोकन' })).toBeVisible();
  await page.getByRole('textbox', { name: 'नाव (मराठीत)' }).fill('निळा चौकोन');
  await page.getByRole('button', { name: 'जतन करा' }).click();
  await expect(page.getByText('निळा चौकोन')).toBeVisible();

  const saved = await storedItem(page, 'निळा चौकोन');
  expect(saved?.photo).toMatchObject({
    type: 'image/jpeg',
    width: 1024,
    height: 614,
    commentLeft: false,
  });
});

test('a family recording plays after reload in Chrome', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'वस्तू' }).click();
  await page.getByRole('button', { name: '+ नवीन वस्तू' }).click();
  await page.getByRole('textbox', { name: 'नाव (मराठीत)' }).fill('चाचणी आवाज');
  await page.locator('label', { hasText: 'वापरायची वस्तू' }).click();
  await page.getByRole('button', { name: 'रेकॉर्ड करा' }).click();
  await expect(page.getByRole('button', { name: 'थांबा' })).toBeVisible();
  await page.waitForTimeout(800);
  await page.getByRole('button', { name: 'थांबा' }).click();
  await expect(page.locator('details')).toContainText(/audio\/webm/i);
  const mime = (await page.locator('details').innerText()).replace(/\s+/g, ' ');
  await page.getByRole('button', { name: 'जतन करा' }).click();
  await expect(page.getByRole('button', { name: 'आवाज ऐका चाचणी आवाज' })).toBeVisible();

  await page.reload();
  await page.getByRole('button', { name: 'वस्तू' }).click();
  const saved = await storedItem(page, 'चाचणी आवाज');
  expect(saved?.recordingMime.toLowerCase()).toContain('audio/webm');
  expect(saved?.recordingMime.toLowerCase()).toContain('opus');
  expect(saved?.recordingBytes).toBeGreaterThan(0);

  await page.evaluate(() => {
    const target = window as Window & { __audio?: string };
    target.__audio = '';
    document.addEventListener(
      'playing',
      (event) => {
        if (event.target instanceof HTMLAudioElement && event.target.currentSrc.startsWith('blob:')) {
          target.__audio = 'playing';
        }
      },
      true,
    );
    document.addEventListener(
      'error',
      (event) => {
        if (event.target instanceof HTMLAudioElement) {
          target.__audio = event.target.error?.message ?? 'audio-error';
        }
      },
      true,
    );
  });
  await page.getByRole('button', { name: 'आवाज ऐका चाचणी आवाज' }).click();
  await expect.poll(async () => page.evaluate(() => (window as Window & { __audio?: string }).__audio)).toBe('playing');
  expect(mime).toMatch(/audio\/webm/i);
});
