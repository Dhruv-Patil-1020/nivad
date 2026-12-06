import { Blob as NodeBlob } from 'node:buffer';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { seedSpecs } from '../domain/seed';
import { db } from './db';
import { addItem, deleteItem, ensureSeed, getItem, listItems, resetDemoData, updateItem } from './items';
import { getSettings, updateSettings } from './settings';

beforeEach(async () => {
  await db.delete();
  await db.open();
});

describe('items', () => {
  it('asks the browser to persist storage once after the first write', async () => {
    const persist = vi.fn(async () => true);
    Object.defineProperty(navigator, 'storage', {
      configurable: true,
      value: { persist },
    });

    await addItem({ categoryId: 'needs', labelMr: 'एक' });
    await addItem({ categoryId: 'needs', labelMr: 'दोन' });

    expect(persist).toHaveBeenCalledTimes(1);
  });

  it('adds, edits, and deletes an item, and delete drops the blobs', async () => {
    // jsdom's Blob does not survive structuredClone. Node's Blob does, which is what fake-indexeddb uses.
    const photo = new NodeBlob([Uint8Array.from([1, 2, 3, 4])], { type: 'image/jpeg' }) as unknown as Blob;
    const recording = new NodeBlob([Uint8Array.from([9, 9, 9])], { type: 'audio/webm' }) as unknown as Blob;
    const created = await addItem({
      categoryId: 'needs',
      labelMr: 'छत्री',
      labelEn: 'umbrella',
      photo,
      recording,
      recordingMime: 'audio/webm;codecs=opus',
    });

    expect(created.labelMr).toBe('छत्री');
    expect((await db.items.get(created.id))?.archived).toBe(0);

    const edited = await updateItem(created.id, { labelMr: 'मोठी छत्री' });
    expect(edited.labelMr).toBe('मोठी छत्री');
    const stored = await getItem(created.id);
    expect(stored?.recording?.size).toBe(recording.size);
    expect(stored?.recordingMime).toBe('audio/webm;codecs=opus');
    expect(stored?.archived).toBe(false);

    await deleteItem(created.id);
    expect(await getItem(created.id)).toBeUndefined();
    const raw = await db.items.toArray();
    expect(raw).toEqual([]);
    expect(raw.some((row) => row.photo || row.recording)).toBe(false);
  });

  it('lists one category and skips archived rows', async () => {
    await addItem({ categoryId: 'needs', labelMr: 'अ' });
    const hidden = await addItem({ categoryId: 'needs', labelMr: 'ब' });
    await updateItem(hidden.id, { archived: true });
    await addItem({ categoryId: 'body', labelMr: 'क' });

    expect((await listItems('needs')).map((item) => item.labelMr)).toEqual(['अ']);
    expect((await listItems()).map((item) => item.labelMr).sort()).toEqual(['अ', 'क']);
  });

  it('seeds once and reset brings the seed back', async () => {
    await ensureSeed();
    await ensureSeed();
    await Promise.all([ensureSeed(), ensureSeed()]);
    expect(await listItems()).toHaveLength(seedSpecs.length);

    await updateSettings({ personName: 'आई' });
    const extra = await addItem({ categoryId: 'needs', labelMr: 'भाकरी' });
    const stick = (await listItems('needs')).find((item) => item.labelMr === 'काठी');
    expect(stick).toBeTruthy();
    await deleteItem(stick!.id);
    await ensureSeed();
    expect((await listItems()).some((item) => item.labelMr === 'काठी')).toBe(false);

    await resetDemoData();
    const restored = await listItems();
    expect(restored).toHaveLength(seedSpecs.length);
    expect(restored.some((item) => item.labelMr === 'काठी')).toBe(true);
    expect(restored.some((item) => item.id === extra.id || item.labelMr === 'भाकरी')).toBe(false);
    expect((await getSettings()).personName).toBe('आई');
    expect((await getSettings()).seededAt).toEqual(expect.any(Number));
    expect((await getSettings()).responseMode).toBe('voice-caregiver-confirm');
  });

  it('adds a demo photo to an old seed row and does not restore a deleted one', async () => {
    await ensureSeed();
    const stick = await db.items.get('seed.use.stick');
    expect(stick?.seedPhotoUrl).toBe('demo/stick.jpg');
    delete stick!.seedPhotoUrl;
    await db.items.put(stick!);
    await deleteItem('seed.use.radio');

    await ensureSeed();

    expect((await getItem('seed.use.stick'))?.seedPhotoUrl).toBe('demo/stick.jpg');
    expect(await getItem('seed.use.radio')).toBeUndefined();
  });
});
