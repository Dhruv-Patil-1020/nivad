import type { TodayBucket, TodayCard } from '../domain/types';
import { db, omitUndefined, rememberWrite } from './db';

/** One non-empty line is one card. Blank lines are ignored. */
export function cardLines(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
}

export async function listTodayCards(bucket?: TodayBucket): Promise<TodayCard[]> {
  const rows = bucket
    ? await db.todayCards.where('bucket').equals(bucket).sortBy('order')
    : await db.todayCards.orderBy('order').toArray();
  return rows.sort((a, b) => a.order - b.order || a.createdAt - b.createdAt);
}

export async function addTodayCard(bucket: TodayBucket, text: string, now = Date.now()): Promise<TodayCard> {
  const trimmed = text.trim();
  if (!trimmed) throw new Error('empty card');
  const existing = await listTodayCards(bucket);
  const card: TodayCard = {
    id: crypto.randomUUID(),
    text: trimmed,
    bucket,
    order: existing.length,
    createdAt: now,
  };
  await db.todayCards.add(card);
  rememberWrite();
  return card;
}

/**
 * Replace one bucket from dictated lines.
 * A line that matches an existing card keeps that card's id and recording.
 */
export async function replaceFromLines(bucket: TodayBucket, text: string, now = Date.now()): Promise<TodayCard[]> {
  const lines = cardLines(text);
  const next = await db.transaction('rw', db.todayCards, async () => {
    const existing = await db.todayCards.where('bucket').equals(bucket).sortBy('order');
    const pool = [...existing];
    const cards: TodayCard[] = lines.map((line, order) => {
      const matchAt = pool.findIndex((card) => card.text === line);
      const match = matchAt >= 0 ? pool.splice(matchAt, 1)[0] : undefined;
      if (match) return { ...match, text: line, bucket, order };
      return { id: crypto.randomUUID(), text: line, bucket, order, createdAt: now };
    });
    await db.todayCards.where('bucket').equals(bucket).delete();
    if (cards.length > 0) await db.todayCards.bulkAdd(cards.map((card) => omitUndefined(card)));
    return cards;
  });
  rememberWrite();
  return next;
}

export async function deleteTodayCard(id: string): Promise<void> {
  const row = await db.todayCards.get(id);
  await db.todayCards.delete(id);
  if (row) {
    const rest = await listTodayCards(row.bucket);
    await Promise.all(rest.map((card, order) => db.todayCards.update(card.id, { order })));
  }
  rememberWrite();
}

export async function saveTodayRecording(id: string, recording: Blob, recordingMime?: string): Promise<TodayCard> {
  const row = await db.todayCards.get(id);
  if (!row) throw new Error('missing card');
  const next: TodayCard = { ...row, recording };
  if (recordingMime) next.recordingMime = recordingMime;
  await db.todayCards.put(omitUndefined(next));
  rememberWrite();
  return next;
}

export async function clearTodayRecording(id: string): Promise<void> {
  const row = await db.todayCards.get(id);
  if (!row) return;
  delete row.recording;
  delete row.recordingMime;
  await db.todayCards.put(row);
  rememberWrite();
}

export async function clearToday(): Promise<void> {
  await db.todayCards.where('bucket').equals('today').delete();
  rememberWrite();
}
