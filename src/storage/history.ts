import { timeBucket } from '../domain/bucket';
import type { Selection, TimeBucket } from '../domain/types';
import { db, rememberWrite } from './db';

export async function addSelection(input: Omit<Selection, 'id'>): Promise<Selection> {
  const row: Selection = { ...input, id: crypto.randomUUID() };
  await db.selections.add(row);
  rememberWrite();
  return row;
}

export async function listSelections(filter: { since?: number } = {}): Promise<Selection[]> {
  const rows = await db.selections.orderBy('at').reverse().toArray();
  if (filter.since === undefined) return rows;
  return rows.filter((row) => row.at >= filter.since!);
}

export async function countsByItemAndBucket(): Promise<Record<string, Record<TimeBucket, number>>> {
  const rows = await db.selections.filter((row) => row.outcome === 'confirmed').toArray();
  const counts: Record<string, Record<TimeBucket, number>> = {};
  for (const row of rows) {
    const current = counts[row.itemId] ?? { morning: 0, midday: 0, evening: 0, night: 0 };
    current[row.bucket] += 1;
    counts[row.itemId] = current;
  }
  return counts;
}

export function bucketNow(epochMs: number): Selection['bucket'] {
  return timeBucket(epochMs);
}
