import Dexie, { type EntityTable } from 'dexie';
import type { AnswerBackClip, EnrollmentRecord, Item, RunTrace, Selection, Settings, TodayCard } from '../domain/types';

/**
 * IndexedDB keys cannot be booleans. `archived` is stored as 0 or 1 so the
 * blueprint index exists, and items.ts converts it back to boolean.
 */
export type StoredItem = Omit<Item, 'archived'> & { archived: 0 | 1 };

export function omitUndefined<T extends object>(value: T): T {
  const copy = { ...value };
  for (const key of Object.keys(copy) as (keyof T)[]) {
    if (copy[key] === undefined) delete copy[key];
  }
  return copy;
}

let persistRequested = false;

/** Ask the browser to keep IndexedDB. Once, and only after a successful write. */
export function rememberWrite(): void {
  if (persistRequested) return;
  persistRequested = true;
  const storage = globalThis.navigator?.storage;
  const persist = storage?.persist?.bind(storage);
  if (!persist) return;
  void Promise.resolve(persist()).catch(() => undefined);
}

export class NivadDatabase extends Dexie {
  items!: EntityTable<StoredItem, 'id'>;
  selections!: EntityTable<Selection, 'id'>;
  settings!: EntityTable<Settings, 'id'>;
  todayCards!: EntityTable<TodayCard, 'id'>;
  answerBacks!: EntityTable<AnswerBackClip, 'id'>;
  enrollment!: EntityTable<EnrollmentRecord, 'id'>;
  traces!: EntityTable<RunTrace, 'id'>;

  constructor() {
    super('nivad');
    this.version(1).stores({
      items: 'id, categoryId, archived, defaultOrder',
      selections: 'id, itemId, at, bucket, outcome',
      settings: 'id',
    });
    this.version(2)
      .stores({
        items: 'id, categoryId, archived, defaultOrder',
        selections: 'id, itemId, at, bucket, outcome',
        settings: 'id',
        todayCards: 'id, bucket, order, createdAt',
        answerBacks: 'id',
        enrollment: 'id',
      })
      .upgrade(async (tx) => {
        await tx.table('items').toCollection().modify((row: { categoryId?: string }) => {
          if (row.categoryId === 'use' || row.categoryId === 'food') row.categoryId = 'needs';
        });
        await tx.table('selections').toCollection().modify((row: { categoryId?: string }) => {
          if (row.categoryId === 'use' || row.categoryId === 'food') row.categoryId = 'needs';
        });
      });
    this.version(3).stores({
      items: 'id, categoryId, archived, defaultOrder',
      selections: 'id, itemId, at, bucket, outcome',
      settings: 'id',
      todayCards: 'id, bucket, order, createdAt',
      answerBacks: 'id',
      enrollment: 'id',
      traces: 'id, endedAt, outcome',
    });
  }
}

export const db = new NivadDatabase();
