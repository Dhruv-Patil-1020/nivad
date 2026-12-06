import { canonicalCategoryId, type CategoryId, type Item } from '../domain/types';
import { buildSeedItems } from '../domain/seed';
import { db, omitUndefined, rememberWrite, type StoredItem } from './db';
import { defaultSettings } from './settings';

export type ItemInput = {
  categoryId: CategoryId;
  labelMr: string;
  labelEn?: string;
  photo?: Blob;
  recording?: Blob;
  recordingMime?: string;
  icon?: string;
};

export type ItemPatch = Partial<ItemInput> & {
  clearPhoto?: boolean;
  clearRecording?: boolean;
  archived?: boolean;
  defaultOrder?: number;
};

function toStored(item: Item): StoredItem {
  return omitUndefined({ ...item, archived: item.archived ? 1 : 0 });
}

function fromStored(row: StoredItem): Item {
  return { ...row, categoryId: canonicalCategoryId(String(row.categoryId)), archived: row.archived === 1 };
}

async function migrateLegacyCategories(): Promise<boolean> {
  let wrote = false;
  await db.items.toCollection().modify((row: { categoryId?: string }) => {
    if (row.categoryId === 'use' || row.categoryId === 'food') {
      row.categoryId = 'needs';
      wrote = true;
    }
  });
  await db.selections.toCollection().modify((row: { categoryId?: string }) => {
    if (row.categoryId === 'use' || row.categoryId === 'food') {
      row.categoryId = 'needs';
      wrote = true;
    }
  });
  return wrote;
}

function trimmedLabel(label: string): string {
  const value = label.trim();
  if (!value) throw new Error('empty label');
  return value;
}

async function nextDefaultOrder(categoryId: CategoryId): Promise<number> {
  const rows = await db.items.where('categoryId').equals(categoryId).toArray();
  return rows.reduce((highest, row) => Math.max(highest, row.defaultOrder), -1) + 1;
}

export async function listItems(categoryId?: CategoryId): Promise<Item[]> {
  const rows = await db.items
    .filter((item) => item.archived === 0 && (!categoryId || item.categoryId === categoryId))
    .toArray();
  return rows.map(fromStored).sort((a, b) => {
    if (a.defaultOrder !== b.defaultOrder) return a.defaultOrder - b.defaultOrder;
    return a.labelMr.localeCompare(b.labelMr, 'mr');
  });
}

export async function getItem(id: string): Promise<Item | undefined> {
  const row = await db.items.get(id);
  return row ? fromStored(row) : undefined;
}

export async function addItem(input: ItemInput, now = Date.now()): Promise<Item> {
  const item: Item = {
    id: crypto.randomUUID(),
    categoryId: input.categoryId,
    labelMr: trimmedLabel(input.labelMr),
    defaultOrder: await nextDefaultOrder(input.categoryId),
    archived: false,
    createdAt: now,
    updatedAt: now,
  };
  const labelEn = input.labelEn?.trim();
  if (labelEn) item.labelEn = labelEn;
  if (input.photo) item.photo = input.photo;
  if (input.recording) {
    item.recording = input.recording;
    if (input.recordingMime) item.recordingMime = input.recordingMime;
  }
  if (input.icon) item.icon = input.icon;
  await db.items.add(toStored(item));
  rememberWrite();
  return item;
}

export async function updateItem(id: string, patch: ItemPatch, now = Date.now()): Promise<Item> {
  const current = await getItem(id);
  if (!current) throw new Error('missing item');
  const next: Item = { ...current, updatedAt: now };
  if (patch.categoryId) next.categoryId = patch.categoryId;
  if (patch.labelMr !== undefined) next.labelMr = trimmedLabel(patch.labelMr);
  if (patch.labelEn !== undefined) {
    const labelEn = patch.labelEn.trim();
    if (labelEn) next.labelEn = labelEn;
    else delete next.labelEn;
  }
  if (patch.clearPhoto) delete next.photo;
  else if (patch.photo) next.photo = patch.photo;
  if (patch.clearRecording) {
    delete next.recording;
    delete next.recordingMime;
  } else if (patch.recording) {
    next.recording = patch.recording;
    if (patch.recordingMime) next.recordingMime = patch.recordingMime;
    else delete next.recordingMime;
  }
  if (patch.icon !== undefined) next.icon = patch.icon;
  if (patch.archived !== undefined) next.archived = patch.archived;
  if (patch.defaultOrder !== undefined) next.defaultOrder = patch.defaultOrder;
  await db.items.put(toStored(next));
  rememberWrite();
  return next;
}

export async function deleteItem(id: string): Promise<void> {
  await db.items.delete(id);
  rememberWrite();
}

/** Add a demo picture onto a seed row that was saved before that file existed. */
async function fillMissingSeedPhotos(now: number): Promise<boolean> {
  let wrote = false;
  for (const seed of buildSeedItems(now)) {
    if (!seed.seedPhotoUrl) continue;
    const row = await db.items.get(seed.id);
    if (!row || row.photo || row.seedPhotoUrl === seed.seedPhotoUrl) continue;
    row.seedPhotoUrl = seed.seedPhotoUrl;
    row.updatedAt = now;
    await db.items.put(row);
    wrote = true;
  }
  return wrote;
}

export async function ensureSeed(now = Date.now()): Promise<void> {
  let wrote = false;
  await db.transaction('rw', db.items, db.selections, db.settings, async () => {
    const existing = await db.settings.get('settings');
    if (!existing?.seededAt) {
      await db.items.bulkAdd(buildSeedItems(now).map(toStored));
      await db.settings.put(
        omitUndefined({
          ...defaultSettings,
          ...existing,
          id: 'settings',
          seededAt: now,
        }),
      );
      wrote = true;
    }
    if (await migrateLegacyCategories()) wrote = true;
    if (await fillMissingSeedPhotos(now)) wrote = true;
  });
  if (wrote) rememberWrite();
}

export async function resetDemoData(now = Date.now()): Promise<void> {
  await db.transaction('rw', db.items, db.selections, db.settings, async () => {
    await db.items.clear();
    await db.items.bulkAdd(buildSeedItems(now).map(toStored));
    const existing = await db.settings.get('settings');
    await db.settings.put(
      omitUndefined({
        ...defaultSettings,
        ...existing,
        id: 'settings',
        seededAt: now,
      }),
    );
  });
  rememberWrite();
}
