import type { Page } from '@playwright/test';
import { expect, test } from './fixture';
import { expectNoSeriousAxe } from './axe';

const photo = Uint8Array.from([255, 216, 255, 217]);
const voice = Uint8Array.from([9, 8, 7, 6, 5]);

async function openSettings(page: Page): Promise<void> {
  await page.goto('/');
  await page.getByRole('button', { name: 'सेटिंग्ज' }).click();
  await expect(page.getByRole('heading', { name: 'सेटिंग्ज' })).toBeVisible();
}

async function readName(page: Page): Promise<string> {
  return page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('nivad');
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    try {
      const row = await new Promise<{ personName?: string } | undefined>((resolve, reject) => {
        const request = db.transaction('settings', 'readonly').objectStore('settings').get('settings');
        request.onsuccess = () => resolve(request.result as { personName?: string } | undefined);
        request.onerror = () => reject(request.error);
      });
      return row?.personName ?? '';
    } finally {
      db.close();
    }
  });
}

test('settings backup controls stay inside 320×640 and have no serious axe violations', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await openSettings(page);
  await expect(page.getByRole('button', { name: 'बॅकअप जतन करा' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'बॅकअप परत आणा', exact: true })).toBeVisible();
  const widths = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  expect(widths.scrollWidth).toBeLessThanOrEqual(widths.innerWidth);
  await expectNoSeriousAxe(page);
});

test('export, clear, and import restore the family record', async ({ page }) => {
  await openSettings(page);
  await page.getByRole('textbox', { name: 'व्यक्तीचं नाव' }).fill('आई');
  await page.getByRole('button', { name: 'जतन करा', exact: true }).click();
  await expect.poll(() => readName(page)).toBe('आई');
  await page.evaluate(
    async ({ photoBytes, voiceBytes }) => {
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        const request = indexedDB.open('nivad');
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
      const photoBlob = new Blob([Uint8Array.from(photoBytes)], { type: 'image/jpeg' });
      const voiceBlob = new Blob([Uint8Array.from(voiceBytes)], { type: 'audio/webm' });
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(['items', 'answerBacks', 'enrollment', 'todayCards'], 'readwrite');
        tx.objectStore('items').put({
          id: 'shawl',
          categoryId: 'needs',
          labelMr: 'शाल',
          photo: photoBlob,
          recording: voiceBlob,
          recordingMime: 'audio/webm',
          defaultOrder: 40,
          archived: 0,
          createdAt: 10,
          updatedAt: 11,
        });
        tx.objectStore('answerBacks').put({
          id: 'coming',
          label: 'मी लगेच येतो',
          recording: voiceBlob,
          recordingMime: 'audio/webm',
          updatedAt: 12,
        });
        tx.objectStore('todayCards').put({
          id: 'card-1',
          text: 'डॉक्टर येणार',
          bucket: 'today',
          order: 0,
          createdAt: 13,
        });
        tx.objectStore('enrollment').put({
          id: 'primary',
          embedding: [0.2, 0.8],
          takes: [{ embedding: [0.2, 0.8], peakDb: -12, at: 14 }],
          threshold: 0.4,
          sampleCount: 1,
          updatedAt: 14,
        });
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
      db.close();
    },
    { photoBytes: Array.from(photo), voiceBytes: Array.from(voice) },
  );

  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'बॅकअप जतन करा' }).click();
  const download = await downloadPromise;
  await expect(page.getByText('बॅकअप जतन झाला.')).toBeVisible();
  const backupPath = await download.path();
  expect(backupPath).toBeTruthy();

  await page.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const request = indexedDB.deleteDatabase('nivad');
        request.onsuccess = () => resolve();
        request.onerror = () => reject(request.error);
        request.onblocked = () => resolve();
      }),
  );
  await page.reload();
  await expect(page.getByRole('heading', { name: 'निवड' })).toBeVisible();
  await page.getByRole('button', { name: 'सेटिंग्ज' }).click();
  await page.locator('input[type="file"]').setInputFiles(backupPath!);
  await expect(page.getByText('बॅकअप परत आला.')).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'व्यक्तीचं नाव' })).toHaveValue('आई');

  await page.reload();
  await page.getByRole('button', { name: 'सेटिंग्ज' }).click();
  await expect(page.getByRole('textbox', { name: 'व्यक्तीचं नाव' })).toHaveValue('आई');
  await page.goto('/');
  await page.getByRole('button', { name: 'पर्याय', exact: true }).click();
  const shawls = page.getByText('शाल', { exact: true });
  await expect(shawls).toHaveCount(2);
  await expect(shawls.nth(0)).toBeVisible();
  await expect(shawls.nth(1)).toBeVisible();

  const restored = await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('nivad');
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    const item = await new Promise<{ photo?: Blob; recording?: Blob } | undefined>((resolve, reject) => {
      const request = db.transaction('items', 'readonly').objectStore('items').get('shawl');
      request.onsuccess = () => resolve(request.result as { photo?: Blob; recording?: Blob } | undefined);
      request.onerror = () => reject(request.error);
    });
    const enrollment = await new Promise<{ embedding?: number[] } | undefined>((resolve, reject) => {
      const request = db.transaction('enrollment', 'readonly').objectStore('enrollment').get('primary');
      request.onsuccess = () => resolve(request.result as { embedding?: number[] } | undefined);
      request.onerror = () => reject(request.error);
    });
    const answer = await new Promise<{ recording?: Blob } | undefined>((resolve, reject) => {
      const request = db.transaction('answerBacks', 'readonly').objectStore('answerBacks').get('coming');
      request.onsuccess = () => resolve(request.result as { recording?: Blob } | undefined);
      request.onerror = () => reject(request.error);
    });
    db.close();
    return {
      photo: item?.photo ? Array.from(new Uint8Array(await item.photo.arrayBuffer())) : [],
      voice: item?.recording ? Array.from(new Uint8Array(await item.recording.arrayBuffer())) : [],
      answer: answer?.recording ? Array.from(new Uint8Array(await answer.recording.arrayBuffer())) : [],
      embedding: enrollment?.embedding ?? [],
    };
  });
  expect(restored.photo).toEqual(Array.from(photo));
  expect(restored.voice).toEqual(Array.from(voice));
  expect(restored.answer).toEqual(Array.from(voice));
  expect(restored.embedding).toEqual([0.2, 0.8]);
});

test('a bad backup shows the Marathi error and leaves stored rows alone', async ({ page }) => {
  await openSettings(page);
  await page.getByRole('textbox', { name: 'व्यक्तीचं नाव' }).fill('आई');
  await page.getByRole('button', { name: 'जतन करा', exact: true }).click();
  await expect.poll(() => readName(page)).toBe('आई');
  const input = page.locator('input[type="file"]');
  const files = [
    { name: 'broken.json', mimeType: 'application/json', buffer: Buffer.from('{') },
    {
      name: 'version.json',
      mimeType: 'application/json',
      buffer: Buffer.from(
        JSON.stringify({
          schemaVersion: 2,
          exportedAt: '2026-12-08T00:00:00.000Z',
          app: 'nivad',
          items: [],
          settings: {},
          todayCards: [],
          answerBacks: [],
          enrollment: null,
        }),
      ),
    },
    { name: 'huge.json', mimeType: 'application/json', buffer: Buffer.alloc(8_000_001, 97) },
  ];
  for (const file of files) {
    await input.setInputFiles(file);
    await expect(page.getByRole('alert')).toContainText('बॅकअप वाचता आला नाही. आधीची माहिती तशीच आहे.');
    await expect(page.getByRole('textbox', { name: 'व्यक्तीचं नाव' })).toHaveValue('आई');
  }
});

test('a crafted voice backup cannot turn off caregiver confirmation', async ({ page }) => {
  await openSettings(page);
  await page.locator('input[type="file"]').setInputFiles({
    name: 'crafted.json',
    mimeType: 'application/json',
    buffer: Buffer.from(
      JSON.stringify({
        schemaVersion: 1,
        exportedAt: '2026-12-08T00:00:00.000Z',
        app: 'nivad',
        items: [],
        settings: { responseMode: 'voice', callBellLongPressOnly: false, personName: 'आई' },
        todayCards: [],
        answerBacks: [],
        enrollment: null,
      }),
    ),
  });
  await expect(page.getByText('बॅकअप परत आला.')).toBeVisible();
  await expect(page.getByRole('radio', { name: /आवाजाने निवड — खात्री घरच्यांकडून/ })).toBeChecked();
  await expect(page.getByRole('switch', { name: /लांब हावर तातडीचं/ })).not.toBeChecked();
  const stored = await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('nivad');
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    const row = await new Promise<{ responseMode?: string; callBellVoiceHoldEnabled?: boolean }>((resolve, reject) => {
      const request = db.transaction('settings', 'readonly').objectStore('settings').get('settings');
      request.onsuccess = () => resolve(request.result as { responseMode?: string; callBellVoiceHoldEnabled?: boolean });
      request.onerror = () => reject(request.error);
    });
    db.close();
    return row;
  });
  expect(stored.responseMode).toBe('voice-caregiver-confirm');
  expect(stored.callBellVoiceHoldEnabled).toBe(false);
});

async function snapshotStores(page: Page): Promise<string> {
  return page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('nivad');
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    const names = ['items', 'selections', 'settings', 'todayCards', 'answerBacks', 'enrollment', 'traces'];
    try {
      return await new Promise<string>((resolve, reject) => {
        const tx = db.transaction(names, 'readonly');
        const rows: Record<string, unknown[]> = {};
        for (const name of names) {
          const request = tx.objectStore(name).getAll();
          request.onsuccess = () => {
            rows[name] = (request.result as Array<Record<string, unknown>>).map((row) => ({
              id: row.id,
              labelMr: row.labelMr,
              personName: row.personName,
              listenMs: row.listenMs,
              itemsPerPage: row.itemsPerPage,
              text: row.text,
              outcome: row.outcome,
              embedding: Array.isArray(row.embedding) ? row.embedding[0] : undefined,
            }));
          };
          request.onerror = () => reject(request.error);
        }
        tx.oncomplete = () => resolve(JSON.stringify(rows));
        tx.onerror = () => reject(tx.error);
      });
    } finally {
      db.close();
    }
  });
}

test('duplicate ids and corrupt settings are refused and every table stays', async ({ page }) => {
  await openSettings(page);
  await page.getByRole('textbox', { name: 'व्यक्तीचं नाव' }).fill('आई');
  await page.getByRole('button', { name: 'जतन करा', exact: true }).click();
  await expect.poll(() => readName(page)).toBe('आई');
  await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('nivad');
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(
        ['items', 'selections', 'todayCards', 'answerBacks', 'enrollment', 'traces'],
        'readwrite',
      );
      tx.objectStore('selections').put({
        id: 'kept-selection',
        itemId: 'shawl',
        categoryId: 'needs',
        at: 15,
        bucket: 'morning',
        outcome: 'confirmed',
        method: 'touch',
      });
      tx.objectStore('todayCards').put({
        id: 'card-kept',
        text: 'डॉक्टर येणार',
        bucket: 'today',
        order: 0,
        createdAt: 13,
      });
      tx.objectStore('answerBacks').put({
        id: 'coming',
        label: 'मी लगेच येतो',
        updatedAt: 12,
      });
      tx.objectStore('enrollment').put({
        id: 'primary',
        embedding: [0.2, 0.8],
        updatedAt: 14,
      });
      tx.objectStore('traces').put({
        id: 'kept-trace',
        runId: 'kept-trace',
        startedAt: 1,
        endedAt: 2,
        elapsedMs: 1,
        outcome: 'confirmed',
        mode: 'touch',
        filterStatus: 'disabled',
        retries: 0,
        ignoredConfirmSounds: 0,
      });
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  });
  const before = await snapshotStores(page);
  const parsed = JSON.parse(before) as Record<string, unknown[]>;
  expect(Object.keys(parsed).sort()).toEqual([
    'answerBacks',
    'enrollment',
    'items',
    'selections',
    'settings',
    'todayCards',
    'traces',
  ]);
  expect(parsed.selections).toEqual([expect.objectContaining({ id: 'kept-selection' })]);
  expect(parsed.traces).toEqual([expect.objectContaining({ id: 'kept-trace' })]);
  expect(parsed.enrollment).toEqual([expect.objectContaining({ id: 'primary' })]);

  const envelope = (settings: unknown, items: unknown[] = []) =>
    Buffer.from(
      JSON.stringify({
        schemaVersion: 1,
        exportedAt: '2026-12-08T00:00:00.000Z',
        app: 'nivad',
        items,
        settings,
        todayCards: [],
        answerBacks: [],
        enrollment: null,
      }),
    );
  const item = {
    categoryId: 'needs',
    labelMr: 'नवीन',
    defaultOrder: 1,
    archived: false,
    createdAt: 2,
    updatedAt: 2,
  };
  const files = [
    {
      name: 'duplicate-items.json',
      buffer: envelope({ personName: 'बदललं' }, [
        { ...item, id: 'same', labelMr: 'एक' },
        { ...item, id: 'same', labelMr: 'दोन' },
      ]),
    },
    { name: 'listen.json', buffer: envelope({ listenMs: { bad: true }, personName: 'बदललं' }) },
    { name: 'page.json', buffer: envelope({ itemsPerPage: '4', personName: 'बदललं' }) },
    {
      name: 'calibration.json',
      buffer: envelope({ personName: 'बदललं', calibration: { noiseFloorDb: { bad: true } } }),
    },
  ];
  const input = page.locator('input[type="file"]');
  for (const file of files) {
    await input.setInputFiles({ name: file.name, mimeType: 'application/json', buffer: file.buffer });
    await expect(page.getByRole('alert')).toContainText('बॅकअप वाचता आला नाही. आधीची माहिती तशीच आहे.');
    expect(await snapshotStores(page)).toBe(before);
    await expect(page.getByRole('textbox', { name: 'व्यक्तीचं नाव' })).toHaveValue('आई');
  }
});
