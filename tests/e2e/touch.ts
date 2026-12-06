import { expect, type Page } from '@playwright/test';

export async function watchMicrophone(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const devices = navigator.mediaDevices;
    if (!devices?.getUserMedia) return;
    const original = devices.getUserMedia.bind(devices);
    devices.getUserMedia = (...args: Parameters<MediaDevices['getUserMedia']>) => {
      (window as unknown as { __nivadMic?: boolean }).__nivadMic = true;
      return original(...args);
    };
  });
}

export async function openOffered(page: Page, name: string): Promise<void> {
  const button = page.getByRole('button', { name, exact: true });
  await expect(button).toBeVisible({ timeout: 20_000 });
  await button.click();
}

export async function startTouch(page: Page): Promise<void> {
  await watchMicrophone(page);
  await page.goto('/?testTiming=1&mode=touch');
  await page.getByRole('button', { name: 'सगळं विचारा — सुरू करा' }).click();
}

export async function expectNoMicrophone(page: Page): Promise<void> {
  expect(await page.evaluate(() => Boolean((window as unknown as { __nivadMic?: boolean }).__nivadMic))).toBe(false);
}
