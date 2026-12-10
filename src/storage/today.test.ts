import { Blob as NodeBlob } from 'node:buffer';
import { beforeEach, describe, expect, it } from 'vitest';
import { db } from './db';
import {
  addTodayCard,
  cardLines,
  clearToday,
  deleteTodayCard,
  listTodayCards,
  rebaseTodayCards,
  replaceFromLines,
  saveTodayRecording,
} from './today';

beforeEach(async () => {
  await db.delete();
  await db.open();
});

describe('today cards', () => {
  it('treats one non-empty line as one card', () => {
    expect(cardLines('पाणी\n\n  चहा  \n')).toEqual(['पाणी', 'चहा']);
  });

  it('replaces a bucket, keeps a recording on the same line, and clears only आज', async () => {
    const created = await replaceFromLines('today', 'पाणी\nचहा');
    expect(created.map((card) => card.text)).toEqual(['पाणी', 'चहा']);
    const recording = new NodeBlob([Uint8Array.from([1, 2, 3, 4, 5])], { type: 'audio/webm' }) as unknown as Blob;
    await saveTodayRecording(created[0]!.id, recording, 'audio/webm');
    const replaced = await replaceFromLines('today', 'चहा\nपाणी\nफळं');
    expect(replaced.map((card) => card.text)).toEqual(['चहा', 'पाणी', 'फळं']);
    expect(replaced.find((card) => card.text === 'पाणी')?.recording?.size).toBe(recording.size);
    expect(replaced.find((card) => card.text === 'चहा')?.recording).toBeUndefined();

    await addTodayCard('heard', 'कोणी आलं होतं का?');
    await deleteTodayCard(replaced[2]!.id);
    expect((await listTodayCards('today')).map((card) => card.text)).toEqual(['चहा', 'पाणी']);
    await clearToday();
    expect(await listTodayCards('today')).toEqual([]);
    expect(await listTodayCards('heard')).toHaveLength(1);
  });

  it('keeps the recording bytes when the line changes and marks them for review', async () => {
    const created = await replaceFromLines('today', 'पंखा लावा');
    const recording = new NodeBlob([Uint8Array.from([7, 7, 7, 7])], { type: 'audio/webm' }) as unknown as Blob;
    await saveTodayRecording(created[0]!.id, recording, 'audio/webm');
    const edited = await replaceFromLines('today', 'दिवा लावा');
    expect(edited[0]?.id).toBe(created[0]?.id);
    expect(edited[0]?.recording?.size).toBe(recording.size);
    expect(edited[0]?.recordingReview).toBe('needs-review');
    expect(edited[0]?.recordedText).toBe('पंखा लावा');
    const reloaded = await listTodayCards('today');
    expect(reloaded[0]?.recording?.size).toBe(recording.size);
    const paired = rebaseTodayCards(reloaded, ['दिवा लावा'], 'today', 1);
    expect(paired[0]?.recordingId).toBe(reloaded[0]?.recordingId);
  });
});
