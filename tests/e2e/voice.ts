import { expect, type Page } from '@playwright/test';

async function readFloor(page: Page): Promise<number | null> {
  return page.evaluate(async () => {
    const row = await new Promise<Record<string, unknown> | undefined>((resolve, reject) => {
      const open = indexedDB.open('nivad');
      open.onerror = () => reject(open.error);
      open.onsuccess = () => {
        const db = open.result;
        if (!db.objectStoreNames.contains('settings')) {
          resolve(undefined);
          return;
        }
        const tx = db.transaction('settings', 'readonly');
        const get = tx.objectStore('settings').get('settings');
        get.onerror = () => reject(get.error);
        get.onsuccess = () => resolve(get.result as Record<string, unknown> | undefined);
      };
    });
    const calibration = row?.calibration as { noiseFloorDb?: number } | undefined;
    return calibration?.noiseFloorDb ?? null;
  });
}

export async function disableSavedYamnet(page: Page): Promise<void> {
  await expect.poll(async () => page.evaluate(async () => {
    const row = await new Promise<Record<string, unknown> | undefined>((resolve, reject) => {
      const open = indexedDB.open('nivad');
      open.onerror = () => reject(open.error);
      open.onsuccess = () => {
        const db = open.result;
        if (!db.objectStoreNames.contains('settings')) {
          resolve(undefined);
          return;
        }
        const get = db.transaction('settings', 'readonly').objectStore('settings').get('settings');
        get.onerror = () => reject(get.error);
        get.onsuccess = () => resolve(get.result as Record<string, unknown> | undefined);
      };
    });
    return Boolean(row?.seededAt);
  }), { timeout: 8_000 }).toBe(true);
  await page.evaluate(async () => {
    await new Promise<void>((resolve, reject) => {
      const open = indexedDB.open('nivad');
      open.onerror = () => reject(open.error);
      open.onsuccess = () => {
        const db = open.result;
        const tx = db.transaction('settings', 'readwrite');
        const store = tx.objectStore('settings');
        const get = store.get('settings');
        get.onerror = () => reject(get.error);
        get.onsuccess = () => {
          const row = (get.result ?? { id: 'settings' }) as Record<string, unknown>;
          row.id = 'settings';
          row.yamnetEnabled = false;
          store.put(row);
        };
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      };
    });
  });
}

export async function startVoice(page: Page): Promise<void> {
  await page.goto('/?testTiming=1&mode=voice');
  await page.getByRole('button', { name: 'सगळं विचारा — सुरू करा' }).click();
}

export async function seedQuietFloor(page: Page): Promise<void> {
  await expect.poll(async () => readFloor(page).then(() => page.evaluate(async () => {
    const row = await new Promise<Record<string, unknown> | undefined>((resolve, reject) => {
      const open = indexedDB.open('nivad');
      open.onerror = () => reject(open.error);
      open.onsuccess = () => {
        const db = open.result;
        if (!db.objectStoreNames.contains('settings')) {
          resolve(undefined);
          return;
        }
        const get = db.transaction('settings', 'readonly').objectStore('settings').get('settings');
        get.onsuccess = () => resolve(get.result as Record<string, unknown> | undefined);
      };
    });
    return Boolean(row?.seededAt);
  })), { timeout: 8_000 }).toBe(true);

  await page.evaluate(async () => {
    await new Promise<void>((resolve, reject) => {
      const open = indexedDB.open('nivad');
      open.onerror = () => reject(open.error);
      open.onsuccess = () => {
        const db = open.result;
        const tx = db.transaction('settings', 'readwrite');
        const store = tx.objectStore('settings');
        const get = store.get('settings');
        get.onerror = () => reject(get.error);
        get.onsuccess = () => {
          const row = (get.result ?? { id: 'settings' }) as Record<string, unknown>;
          row.id = 'settings';
          row.noiseSuppression = false;
          row.calibration = {
            noiseFloorDb: -60,
            haPeakDb: -18,
            haMedianMs: 350,
            marginDb: 15,
            thresholdDb: -45,
            at: 1,
            device: 'playwright',
          };
          store.put(row);
        };
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      };
    });
  });
  await expect.poll(() => readFloor(page), { timeout: 5_000 }).toBe(-60);
}
