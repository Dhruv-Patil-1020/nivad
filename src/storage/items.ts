import { displayCategory, displayOrder, isListedItem } from '../domain/domains';
import { canonicalCategoryId, type CategoryId, type Item } from '../domain/types';
import { buildSeedItems } from '../domain/seed';
import { db, omitUndefined, rememberWrite, type StoredItem } from './db';
import { defaultSettings, getSettings, updateSettings } from './settings';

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

/** Swap one listed row with its neighbour and store 0..n as `sortOrder`. `defaultOrder` stays put. */
export async function moveItem(id: string, direction: 'up' | 'down'): Promise<void> {
  const current = await getItem(id);
  if (!current || current.archived || !isListedItem(current)) return;
  const categoryId = displayCategory(current);
  const rows = (await listItems())
    .filter((item) => isListedItem(item) && displayCategory(item) === categoryId)
    .sort((a, b) => displayOrder(a) - displayOrder(b) || a.labelMr.localeCompare(b.labelMr, 'mr'));
  const index = rows.findIndex((item) => item.id === id);
  const nextIndex = index + (direction === 'up' ? -1 : 1);
  if (index < 0 || nextIndex < 0 || nextIndex >= rows.length) return;
  const ordered = rows.slice();
  const [moved] = ordered.splice(index, 1);
  if (!moved) return;
  ordered.splice(nextIndex, 0, moved);
  const now = Date.now();
  await db.transaction('rw', db.items, async () => {
    for (let position = 0; position < ordered.length; position += 1) {
      const item = ordered[position];
      if (!item || item.sortOrder === position) continue;
      await db.items.update(item.id, { sortOrder: position, updatedAt: now });
    }
  });
  rememberWrite();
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
  if (patch.labelMr !== undefined) {
    const labelMr = trimmedLabel(patch.labelMr);
    if (
      labelMr !== current.labelMr &&
      current.recording &&
      current.recording.size > 0 &&
      !patch.recording &&
      !patch.clearRecording
    ) {
      next.recordedText = current.recordingReview === 'needs-review' && current.recordedText ? current.recordedText : current.labelMr;
      next.recordingReview = 'needs-review';
    }
    next.labelMr = labelMr;
  }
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
    delete next.recordingId;
    delete next.recordedText;
    delete next.recordingReview;
  } else if (patch.recording) {
    if (patch.recording.size <= 0) throw new Error('empty recording');
    const mime = (patch.recordingMime || patch.recording.type || 'application/octet-stream').trim();
    next.recording = patch.recording.type ? patch.recording : new Blob([patch.recording], { type: mime });
    next.recordingMime = mime;
    next.recordingId = crypto.randomUUID();
    next.recordedText = next.labelMr;
    next.recordingReview = 'current';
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
  if (isAdditionalSeed(id)) {
    const settings = await getSettings();
    const retired = new Set(settings.retiredSeedIds ?? []);
    retired.add(id);
    await updateSettings({ retiredSeedIds: [...retired] });
  }
  rememberWrite();
}

function isAdditionalSeed(id: string) {
  return id === 'seed.person.talk-grandson' || id.startsWith('seed.home.');
}

/** Only insert missing additions. Never replace a household edit or restore a deliberate deletion. */
async function addMissingSeeds(now: number): Promise<boolean> {
  const retired = (await db.settings.get('settings'))?.retiredSeedIds ?? [];
  const seeds = buildSeedItems(now).filter(({ id }) => isAdditionalSeed(id) && !retired.includes(id));
  const rows = await db.items.bulkGet(seeds.map(({ id }) => id));
  const missing = seeds.filter((_, i) => !rows[i]);
  if (!missing.length) return false;
  await db.items.bulkAdd(missing.map(toStored));
  return true;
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
    if (await addMissingSeeds(now)) wrote = true;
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
