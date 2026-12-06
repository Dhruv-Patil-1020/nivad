import { beforeEach, describe, expect, it } from 'vitest';
import { db } from './db';
import { addSelection, countsByItemAndBucket, listSelections } from './history';

beforeEach(async () => {
  await db.delete();
  await db.open();
});

describe('history storage', () => {
  it('filters by since and counts only confirmed rows', async () => {
    await addSelection({
      itemId: 'tea',
      categoryId: 'needs',
      at: 1_000,
      bucket: 'morning',
      outcome: 'confirmed',
      method: 'touch',
    });
    await addSelection({
      itemId: 'tea',
      categoryId: 'needs',
      at: 5_000,
      bucket: 'evening',
      outcome: 'rejected',
      method: 'touch',
    });
    await addSelection({
      itemId: 'water',
      categoryId: 'needs',
      at: 9_000,
      bucket: 'morning',
      outcome: 'confirmed',
      method: 'voice',
    });
    const since = await listSelections({ since: 8_000 });
    expect(since.map((row) => row.itemId)).toEqual(['water']);
    const counts = await countsByItemAndBucket();
    expect(counts.tea).toEqual({ morning: 1, midday: 0, evening: 0, night: 0 });
    expect(counts.water?.morning).toBe(1);
  });
});