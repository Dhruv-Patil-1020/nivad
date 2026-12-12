import { Blob as NodeBlob } from 'node:buffer';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AnswerBackClip, EnrollmentRecord, TodayCard } from '../domain/types';
import {
  BACKUP_MAX_BYTES,
  BackupRejected,
  exportBackupJson,
  importBackup,
  readBlobBytes,
} from './backup';
import { db } from './db';
import { getSettings } from './settings';

const photoBytes = Uint8Array.from([1, 2, 3, 4, 255]);
const voiceBytes = Uint8Array.from([9, 8, 7, 6]);

function bytesOf(blob: Blob): Promise<Uint8Array> {
  return readBlobBytes(blob);
}

function backupFile(extra: {
  items?: unknown[];
  settings?: unknown;
  todayCards?: unknown[];
  answerBacks?: unknown[];
  enrollment?: unknown;
}): string {
  return JSON.stringify({
    schemaVersion: 1,
    exportedAt: '2026-12-08T00:00:00.000Z',
    app: 'nivad',
    items: extra.items ?? [],
    settings: extra.settings ?? {},
    todayCards: extra.todayCards ?? [],
    answerBacks: extra.answerBacks ?? [],
    enrollment: extra.enrollment === undefined ? null : extra.enrollment,
  });
}

async function storedProof() {
  const [items, selections, settings, cards, answers, enrollment, traces] = await Promise.all([
    db.items.toArray(),
    db.selections.toArray(),
    db.settings.toArray(),
    db.todayCards.toArray(),
    db.answerBacks.toArray(),
    db.enrollment.toArray(),
    db.traces.toArray(),
  ]);
  return {
    items: items.map((row) => `${row.id}:${row.labelMr}`),
    selections: selections.map((row) => row.id),
    settings: settings.map((row) => `${row.personName}:${row.listenMs}:${row.itemsPerPage}:${row.responseMode}`),
    cards: cards.map((row) => `${row.id}:${row.text}`),
    answers: answers.map((row) => row.id),
    enrollment: enrollment.map((row) => row.embedding?.[0] ?? null),
    traces: traces.map((row) => `${row.id}:${row.outcome}`),
    counts: [items.length, selections.length, settings.length, cards.length, answers.length, enrollment.length, traces.length],
  };
}

async function seedFamily(): Promise<void> {
  await db.items.put({
    id: 'shawl',
    categoryId: 'needs',
    labelMr: 'शाल',
    photo: new NodeBlob([photoBytes], { type: 'image/jpeg' }) as unknown as Blob,
    recording: new NodeBlob([voiceBytes], { type: 'audio/webm' }) as unknown as Blob,
    recordingMime: 'audio/webm',
    seedPhotoUrl: 'demo/shawl.jpg',
    defaultOrder: 4,
    archived: 0,
    createdAt: 10,
    updatedAt: 11,
  });
  const card: TodayCard = {
    id: 'card-1',
    text: 'डॉक्टर येणार',
    bucket: 'today',
    order: 0,
    createdAt: 12,
    recording: new NodeBlob([voiceBytes], { type: 'audio/webm' }) as unknown as Blob,
    recordingMime: 'audio/webm',
  };
  await db.todayCards.put(card);
  const answer: AnswerBackClip = {
    id: 'coming',
    label: 'मी लगेच येतो',
    recording: new NodeBlob([voiceBytes], { type: 'audio/webm' }) as unknown as Blob,
    recordingMime: 'audio/webm',
    updatedAt: 13,
  };
  await db.answerBacks.put(answer);
  const enrollment: EnrollmentRecord = {
    id: 'primary',
    embedding: [0.25, 0.75],
    takes: [{ embedding: [0.25, 0.75], peakDb: -12, at: 14 }],
    threshold: 0.4,
    sampleCount: 1,
    updatedAt: 14,
  };
  await db.enrollment.put(enrollment);
  await db.settings.put({
    ...(await getSettings()),
    personName: 'आई',
    resultLine: 'आई यांनी हे निवडलं',
    resultLineCustomized: false,
    responseMode: 'touch',
    callBellVoiceHoldEnabled: false,
    uiLang: 'mr',
  });
  await db.selections.put({
    id: 'kept-selection',
    itemId: 'shawl',
    categoryId: 'needs',
    at: 15,
    bucket: 'morning',
    outcome: 'confirmed',
    method: 'touch',
  });
}

beforeEach(async () => {
  await db.delete();
  await db.open();
});

describe('backup', () => {
  it('round-trips items, photos, recordings, enrollment, and settings', async () => {
    await seedFamily();
    const json = await exportBackupJson(new Date('2026-12-08T08:00:00.000Z'));
    const parsed = JSON.parse(json) as { schemaVersion: number; app: string; selections?: unknown };
    expect(parsed).toMatchObject({ schemaVersion: 1, app: 'nivad', exportedAt: '2026-12-08T08:00:00.000Z' });
    expect(parsed.selections).toBeUndefined();
    expect(json).not.toContain('waveform');

    await db.items.clear();
    await db.settings.clear();
    await db.todayCards.clear();
    await db.answerBacks.clear();
    await db.enrollment.clear();
    // jsdom's Blob does not survive IndexedDB. Node's Blob does, which is what fake-indexeddb clones.
    vi.stubGlobal('Blob', NodeBlob);
    await importBackup(json);
    vi.unstubAllGlobals();

    const item = await db.items.get('shawl');
    expect(item?.labelMr).toBe('शाल');
    expect(item?.seedPhotoUrl).toBe('demo/shawl.jpg');
    expect(item?.photo ? await bytesOf(item.photo) : null).toEqual(photoBytes);
    expect(item?.recording ? await bytesOf(item.recording) : null).toEqual(voiceBytes);
    const card = await db.todayCards.get('card-1');
    expect(card?.text).toBe('डॉक्टर येणार');
    expect(card?.recording ? await bytesOf(card.recording) : null).toEqual(voiceBytes);
    const answer = await db.answerBacks.get('coming');
    expect(answer?.recording ? await bytesOf(answer.recording) : null).toEqual(voiceBytes);
    expect((await db.enrollment.get('primary'))?.embedding).toEqual([0.25, 0.75]);
    await expect(getSettings()).resolves.toMatchObject({
      personName: 'आई',
      responseMode: 'touch',
      callBellVoiceHoldEnabled: false,
      uiLang: 'mr',
    });
    expect(await db.selections.get('kept-selection')).toBeTruthy();
  });

  it('rejects a bad file before it changes stored rows', async () => {
    await seedFamily();
    const cases = [
      '{',
      JSON.stringify({ schemaVersion: 2, exportedAt: '2026-12-08T00:00:00.000Z', app: 'nivad', items: [], settings: {}, todayCards: [], answerBacks: [], enrollment: null }),
      'x'.repeat(BACKUP_MAX_BYTES + 1),
      JSON.stringify({
        schemaVersion: 1,
        exportedAt: '2026-12-08T00:00:00.000Z',
        app: 'nivad',
        items: [{ id: 'x', categoryId: 'needs', labelMr: 'शाल', defaultOrder: 0, archived: false, createdAt: 1, updatedAt: 1, photo: { mime: 'image/svg+xml', base64: btoa('<svg>') } }],
        settings: {},
        todayCards: [],
        answerBacks: [],
        enrollment: null,
      }),
    ];
    for (const file of cases) {
      await expect(importBackup(file)).rejects.toBeInstanceOf(BackupRejected);
    }
    expect((await db.items.get('shawl'))?.labelMr).toBe('शाल');
    expect((await getSettings()).personName).toBe('आई');
    expect(await db.selections.count()).toBe(1);
  });

  it('normalizes a crafted backup that would weaken confirmation or the call bell', async () => {
    await db.items.put({
      id: 'kept',
      categoryId: 'needs',
      labelMr: 'काठी',
      defaultOrder: 0,
      archived: 0,
      createdAt: 1,
      updatedAt: 1,
    });
    await importBackup(
      JSON.stringify({
        schemaVersion: 1,
        exportedAt: '2026-12-08T00:00:00.000Z',
        app: 'nivad',
        items: [],
        settings: { responseMode: 'voice', callBellLongPressOnly: false, personName: 'आई' },
        todayCards: [],
        answerBacks: [],
        enrollment: null,
      }),
    );
    const settings = await getSettings();
    expect(settings.responseMode).toBe('voice-caregiver-confirm');
    expect(settings.callBellVoiceHoldEnabled).toBe(false);
    expect(settings.callBellLongPressOnly).toBe(false);
    expect(settings.personName).toBe('आई');
    expect(settings.uiLang).toBe('mr');
  });

  it('rejects duplicate ids and corrupt settings before opening a write', async () => {
    await seedFamily();
    await db.traces.put({
      id: 'kept-trace',
      runId: 'kept-trace',
      startedAt: 1,
      endedAt: 2,
      elapsedMs: 1,
      outcome: 'confirmed',
      mode: 'touch',
      filterStatus: 'disabled',
      retries: 0,
      ignoredConfirmSounds: 0,
    });
    const before = await storedProof();
    expect(before.counts).toEqual([1, 1, 1, 1, 1, 1, 1]);
    const item = {
      categoryId: 'needs',
      labelMr: 'नवीन',
      defaultOrder: 1,
      archived: false,
      createdAt: 2,
      updatedAt: 2,
    };
    const card = { text: 'दुसरी', bucket: 'today', order: 1, createdAt: 3 };
    const files = [
      backupFile({
        items: [
          { ...item, id: 'same', labelMr: 'एक' },
          { ...item, id: 'same', labelMr: 'दोन' },
        ],
        settings: { personName: 'बदललं' },
      }),
      backupFile({
        items: [
          { ...item, id: 'same' },
          { ...item, id: ' same ' },
        ],
      }),
      backupFile({
        todayCards: [
          { ...card, id: 'card-a' },
          { ...card, id: 'card-a' },
        ],
      }),
      backupFile({
        answerBacks: [
          { id: 'coming', label: 'एक', updatedAt: 1 },
          { id: 'coming', label: 'दोन', updatedAt: 2 },
        ],
      }),
      backupFile({ enrollment: [{ id: 'primary' }, { id: 'primary' }] }),
      backupFile({ settings: { listenMs: { bad: true }, personName: 'बदललं' } }),
      backupFile({ settings: { itemsPerPage: '4', personName: 'बदललं' } }),
      backupFile({
        settings: {
          personName: 'बदललं',
          calibration: { noiseFloorDb: { bad: true } },
        },
      }),
    ];
    for (const file of files) {
      const spy = vi.spyOn(db, 'transaction');
      await expect(importBackup(file)).rejects.toBeInstanceOf(BackupRejected);
      expect(spy).not.toHaveBeenCalled();
      spy.mockRestore();
      expect(await storedProof()).toEqual(before);
    }
  });

  it('keeps an explicit voice-hold opt-in and a finite calibration', async () => {
    await importBackup(
      backupFile({
        settings: {
          responseMode: 'voice',
          callBellLongPressOnly: false,
          callBellVoiceHoldEnabled: true,
          personName: 'आई',
          calibration: {
            noiseFloorDb: -60,
            haPeakDb: -18,
            haMedianMs: 350,
            marginDb: 15,
            thresholdDb: -45,
            at: 10,
            device: 'phone',
          },
        },
      }),
    );
    const settings = await getSettings();
    expect(settings.responseMode).toBe('voice-caregiver-confirm');
    expect(settings.callBellVoiceHoldEnabled).toBe(true);
    expect(settings.callBellLongPressOnly).toBe(false);
    expect(settings.calibration).toMatchObject({ noiseFloorDb: -60, device: 'phone', at: 10 });
  });

  it('rolls back when a write fails inside the import transaction', async () => {
    await db.items.put({
      id: 'kept',
      categoryId: 'needs',
      labelMr: 'काठी',
      defaultOrder: 0,
      archived: 0,
      createdAt: 1,
      updatedAt: 1,
    });
    const json = JSON.stringify({
      schemaVersion: 1,
      exportedAt: '2026-12-08T00:00:00.000Z',
      app: 'nivad',
      items: [
        {
          id: 'next',
          categoryId: 'needs',
          labelMr: 'शाल',
          defaultOrder: 1,
          archived: false,
          createdAt: 2,
          updatedAt: 2,
        },
      ],
      settings: { personName: 'आई' },
      todayCards: [],
      answerBacks: [],
      enrollment: null,
    });
    const spy = vi.spyOn(db.items, 'bulkPut').mockRejectedValueOnce(new Error('disk'));
    await expect(importBackup(json)).rejects.toMatchObject({ code: 'write' });
    spy.mockRestore();
    expect((await db.items.get('kept'))?.labelMr).toBe('काठी');
    expect(await db.items.get('next')).toBeUndefined();
    expect((await getSettings()).personName).not.toBe('आई');
  });
});
