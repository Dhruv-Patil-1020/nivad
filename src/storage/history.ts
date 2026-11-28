import { timeBucket } from '../domain/bucket';
import type { Selection } from '../domain/types';
import { db, rememberWrite } from './db';

export async function addSelection(input: Omit<Selection, 'id'>): Promise<Selection> {
  const row: Selection = { ...input, id: crypto.randomUUID() };
  await db.selections.add(row);
  rememberWrite();
  return row;
}

export async function listSelections(): Promise<Selection[]> {
  return db.selections.orderBy('at').reverse().toArray();
}

export function bucketNow(epochMs: number): Selection['bucket'] {
  return timeBucket(epochMs);
}
