import { withSemanticText } from '../domain/recordingBind';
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
 * Exact text keeps the card.
 * A changed line keeps the nearest unmatched card, including its audio, and marks that audio for review.
 * The previous blob is not deleted by the text edit.
 */
export function rebaseTodayCards(existing: readonly TodayCard[], lines: readonly string[], bucket: TodayBucket, now: number): TodayCard[] {
  const pool = existing.map((card) => ({ ...card }));
  const used = new Set<string>();
  const exact = lines.map((line) => {
    const match = pool.find((card) => !used.has(card.id) && card.text === line);
    if (!match) return undefined;
    used.add(match.id);
    return match;
  });
  const leftovers = pool.filter((card) => !used.has(card.id));
  let leftoverAt = 0;
  return lines.map((line, order) => {
    const match = exact[order];
    if (match) return { ...match, text: line, bucket, order };
    const leftover = leftovers[leftoverAt];
    leftoverAt += 1;
    if (leftover) return { ...withSemanticText(leftover, line), bucket, order };
    return { id: crypto.randomUUID(), text: line, bucket, order, createdAt: now };
  });
}

/**
 * Replace one bucket from dictated lines.
 * A line that matches an existing card keeps that card's id and recording.
 */
export async function replaceFromLines(bucket: TodayBucket, text: string, now = Date.now()): Promise<TodayCard[]> {
  const lines = cardLines(text);
  const next = await db.transaction('rw', db.todayCards, async () => {
    const existing = await db.todayCards.where('bucket').equals(bucket).sortBy('order');
    const cards = rebaseTodayCards(existing, lines, bucket, now);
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

export async function saveTodayRecording(id: string, recording: Blob, recordingMime?: string, expectedText?: string): Promise<TodayCard> {
  return db.transaction('rw', db.todayCards, async () => {
    const row = await db.todayCards.get(id);
    if (!row || (expectedText !== undefined && row.text !== expectedText)) throw new Error('card changed');
    if (!recording || recording.size <= 0) throw new Error('empty recording');
    const mime = (recordingMime || recording.type || 'application/octet-stream').trim();
    const next: TodayCard = {
      ...row,
      recording: recording.type ? recording : new Blob([recording], { type: mime }),
      recordingMime: mime,
      recordingId: crypto.randomUUID(),
      recordedText: row.text,
      recordingReview: 'current',
    };
    await db.todayCards.put(omitUndefined(next));
    rememberWrite();
    return next;
  });
}

export async function clearTodayRecording(id: string): Promise<void> {
  const row = await db.todayCards.get(id);
  if (!row) return;
  delete row.recording;
  delete row.recordingMime;
  delete row.recordingId;
  delete row.recordedText;
  delete row.recordingReview;
  await db.todayCards.put(row);
  rememberWrite();
}

export async function clearToday(): Promise<void> {
  await db.todayCards.where('bucket').equals('today').delete();
  rememberWrite();
}
