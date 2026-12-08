import { timeBucket } from '../domain/bucket';
import type { Selection, TimeBucket } from '../domain/types';
import { db, rememberWrite } from './db';

/** One id per bedside run. A reload or a restart must not reuse it. */
export function createRunId(now = Date.now()): string {
  try {
    const randomUUID = globalThis.crypto?.randomUUID?.bind(globalThis.crypto);
    if (randomUUID) {
      const value = randomUUID();
      if (typeof value === 'string' && value.length > 0 && value.length <= 80) return value;
    }
  } catch {
    /* Older runtimes have no randomUUID. */
  }
  const entropy = Math.random().toString(16).slice(2).padEnd(8, '0');
  const stamp = Number.isFinite(now) ? Math.floor(now).toString(16) : '0';
  return `${stamp}-${entropy}`;
}

/** One confirmed row per run and item. A second write with this id is the same confirmation. */
export function confirmedSelectionId(runId: string, itemId: string, categoryId: string): string {
  const id = runId.trim();
  return `${id.length > 0 ? id : '0'}:confirmed:${itemId}:${categoryId}`;
}

function isConstraint(error: unknown): boolean {
  return typeof error === 'object' && error !== null && 'name' in error && error.name === 'ConstraintError';
}

export async function addSelection(input: Omit<Selection, 'id'> & { id?: string }): Promise<Selection> {
  const id = input.id && input.id.length > 0 ? input.id : crypto.randomUUID();
  const row: Selection = {
    id,
    itemId: input.itemId,
    categoryId: input.categoryId,
    at: input.at,
    bucket: input.bucket,
    outcome: input.outcome,
    method: input.method,
  };
  try {
    await db.selections.add(row);
  } catch (error) {
    if (input.id && isConstraint(error)) {
      const existing = await db.selections.get(id);
      if (existing) return existing;
    }
    throw error;
  }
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
