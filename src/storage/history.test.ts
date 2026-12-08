import { beforeEach, describe, expect, it, vi } from 'vitest';
import { db } from './db';
import { addSelection, confirmedSelectionId, countsByItemAndBucket, createRunId, listSelections } from './history';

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

  it('writes one confirmed row when the same confirmation id arrives twice', async () => {
    const first = await addSelection({
      id: '1:confirmed:stick:needs',
      itemId: 'stick',
      categoryId: 'needs',
      at: 1_000,
      bucket: 'morning',
      outcome: 'confirmed',
      method: 'caregiver',
    });
    const second = await addSelection({
      id: '1:confirmed:stick:needs',
      itemId: 'stick',
      categoryId: 'needs',
      at: 2_000,
      bucket: 'morning',
      outcome: 'confirmed',
      method: 'caregiver',
    });
    const rows = await db.selections.toArray();
    expect(rows).toHaveLength(1);
    expect(second.id).toBe(first.id);
    expect(rows[0]?.at).toBe(1_000);
    await addSelection({
      id: '2:confirmed:stick:needs',
      itemId: 'stick',
      categoryId: 'needs',
      at: 3_000,
      bucket: 'morning',
      outcome: 'confirmed',
      method: 'caregiver',
    });
    expect(await db.selections.count()).toBe(2);
  });

  it('builds the confirmation id from the run id', () => {
    expect(confirmedSelectionId('abc', 'stick', 'needs')).toBe('abc:confirmed:stick:needs');
    expect(confirmedSelectionId('  ', 'stick', 'needs')).toBe('0:confirmed:stick:needs');
  });

  it('uses a timestamp and random when randomUUID is unavailable', () => {
    const random = vi.spyOn(Math, 'random');
    random.mockReturnValueOnce(0.1).mockReturnValueOnce(0.2);
    const original = globalThis.crypto;
    vi.stubGlobal('crypto', undefined);
    try {
      const first = createRunId(1_700_000_000_000);
      const second = createRunId(1_700_000_000_000);
      expect(first).toMatch(/^[0-9a-f]+-[0-9a-f]+$/);
      expect(second).toMatch(/^[0-9a-f]+-[0-9a-f]+$/);
      expect(first).not.toBe(second);
      expect(first.length).toBeLessThanOrEqual(80);
    } finally {
      random.mockRestore();
      vi.stubGlobal('crypto', original);
    }
  });
});