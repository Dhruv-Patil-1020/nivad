import type { AnswerBackClip, AnswerBackId, EnrollmentRecord, EnrollmentTake, TodayCard } from '../domain/types';
import { canonicalCategoryId } from '../domain/types';
import { db, omitUndefined, rememberWrite, type StoredItem } from './db';
import { mergeSettings } from './settings';

export const BACKUP_SCHEMA_VERSION = 1;
/** Whole JSON file, before IndexedDB is opened for a write. */
export const BACKUP_MAX_BYTES = 8_000_000;
/** One photo or recording, after base64 decode. */
export const BACKUP_MAX_BLOB_BYTES = 1_500_000;
export const BACKUP_MAX_ITEMS = 200;
export const BACKUP_MAX_CARDS = 100;
export const BACKUP_MAX_TAKES = 20;
export const BACKUP_MAX_EMBEDDING = 4096;
/** Settings slider. Import rejects a listen time outside this range. */
export const BACKUP_LISTEN_MS = { min: 2000, max: 8000 } as const;
/** The screen stores 4 and does not edit this. Import still bounds it. */
export const BACKUP_ITEMS_PER_PAGE = { min: 1, max: 8 } as const;
export const BACKUP_CYCLES = { min: 1, max: 5 } as const;

const answerIds = new Set<AnswerBackId>(['ordered', 'coming', 'later', 'check']);
const categories = new Set(['urgent', 'today', 'heard', 'body', 'needs', 'person', 'activities', 'say', 'decision', 'use', 'food']);
const modes = new Set(['voice', 'voice-caregiver-confirm', 'touch', 'caregiver', 'partner']);
const voicePreferences = new Set(['family-first', 'piper-first']);
const photoSizes = new Set(['off', 'medium', 'large']);
const micPresets = new Set(['quiet_room', 'close_mic']);
const uiLangs = new Set(['en', 'mr']);
const calibrationNumbers = ['noiseFloorDb', 'haPeakDb', 'haMedianMs', 'marginDb', 'thresholdDb', 'at'] as const;

export class BackupRejected extends Error {
  readonly code: 'parse' | 'schema' | 'shape' | 'mime' | 'size' | 'write';

  constructor(code: BackupRejected['code']) {
    super(code);
    this.name = 'BackupRejected';
    this.code = code;
  }
}

type BackupBlob = { mime: string; base64: string };

type Prepared = {
  items: StoredItem[];
  settings: ReturnType<typeof mergeSettings>;
  todayCards: TodayCard[];
  answerBacks: AnswerBackClip[];
  enrollment: EnrollmentRecord | null;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function allowedMime(mime: string): boolean {
  const value = mime.trim().toLowerCase();
  if (value === 'image/svg+xml') return false;
  return value.startsWith('image/') || value.startsWith('audio/');
}

function decodeBlob(value: unknown): Blob {
  if (!isRecord(value) || typeof value.mime !== 'string' || typeof value.base64 !== 'string') {
    throw new BackupRejected('shape');
  }
  if (!allowedMime(value.mime)) throw new BackupRejected('mime');
  const maxChars = Math.ceil(BACKUP_MAX_BLOB_BYTES / 3) * 4 + 8;
  if (value.base64.length > maxChars) throw new BackupRejected('size');
  let binary: string;
  try {
    binary = atob(value.base64);
  } catch {
    throw new BackupRejected('shape');
  }
  if (binary.length > BACKUP_MAX_BLOB_BYTES) throw new BackupRejected('size');
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return new Blob([bytes], { type: value.mime.trim().toLowerCase() });
}

function optionalBlob(value: unknown): Blob | undefined {
  if (value === undefined || value === null) return undefined;
  return decodeBlob(value);
}

/** IndexedDB can hand back a Blob whose `arrayBuffer` is missing in tests. */
export async function readBlobBytes(blob: Blob): Promise<Uint8Array> {
  if (typeof blob.arrayBuffer === 'function') return new Uint8Array(await blob.arrayBuffer());
  const buffer = await new Promise<ArrayBuffer>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as ArrayBuffer);
    reader.onerror = () => reject(reader.error ?? new Error('blob'));
    reader.readAsArrayBuffer(blob);
  });
  return new Uint8Array(buffer);
}

export async function blobToBackup(blob: Blob, mime?: string): Promise<BackupBlob> {
  const type = (mime || blob.type || '').trim().toLowerCase();
  if (!allowedMime(type)) throw new BackupRejected('mime');
  const bytes = await readBlobBytes(blob);
  if (bytes.byteLength > BACKUP_MAX_BLOB_BYTES) throw new BackupRejected('size');
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return { mime: type, base64: btoa(binary) };
}

function finiteNumber(value: unknown, code: BackupRejected['code'] = 'shape'): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) throw new BackupRejected(code);
  return value;
}

function embedding(value: unknown): number[] {
  if (!Array.isArray(value) || value.length === 0 || value.length > BACKUP_MAX_EMBEDDING) {
    throw new BackupRejected('shape');
  }
  return value.map((item) => finiteNumber(item));
}

function text(value: unknown, max: number): string {
  if (typeof value !== 'string') throw new BackupRejected('shape');
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > max) throw new BackupRejected('shape');
  return trimmed;
}

async function blobField(blob: Blob | undefined, mime?: string): Promise<BackupBlob | undefined> {
  if (!blob || blob.size === 0) return undefined;
  return blobToBackup(blob, mime || blob.type);
}

function prepareItem(value: unknown): StoredItem {
  if (!isRecord(value)) throw new BackupRejected('shape');
  const categoryId = value.categoryId;
  if (typeof categoryId !== 'string' || !categories.has(categoryId)) throw new BackupRejected('shape');
  const photo = optionalBlob(value.photo);
  const recording = optionalBlob(value.recording);
  const item: StoredItem = {
    id: text(value.id, 80),
    categoryId: canonicalCategoryId(categoryId),
    labelMr: text(value.labelMr, 200),
    defaultOrder: finiteNumber(value.defaultOrder),
    archived: value.archived === true || value.archived === 1 ? 1 : 0,
    createdAt: finiteNumber(value.createdAt),
    updatedAt: finiteNumber(value.updatedAt),
  };
  if (typeof value.labelEn === 'string' && value.labelEn.trim()) item.labelEn = value.labelEn.trim().slice(0, 200);
  if (typeof value.icon === 'string' && value.icon.trim()) item.icon = value.icon.trim().slice(0, 80);
  const seedPhotoUrl = typeof value.seedPhotoUrl === 'string' ? safeRelativePath(value.seedPhotoUrl) : undefined;
  if (seedPhotoUrl) item.seedPhotoUrl = seedPhotoUrl;
  if (typeof value.seedClipKey === 'string' && value.seedClipKey.trim()) item.seedClipKey = value.seedClipKey.trim().slice(0, 80);
  if (photo) item.photo = photo;
  if (recording) item.recording = recording;
  if (typeof value.recordingMime === 'string' && allowedMime(value.recordingMime)) {
    item.recordingMime = value.recordingMime.trim().toLowerCase();
  }
  if (typeof value.recordingId === 'string' && value.recordingId.trim()) item.recordingId = value.recordingId.trim().slice(0, 80);
  if (typeof value.recordedText === 'string' && value.recordedText.trim()) item.recordedText = value.recordedText.trim().slice(0, 200);
  if (value.recordingReview === 'current' || value.recordingReview === 'needs-review') item.recordingReview = value.recordingReview;
  if (typeof value.sortOrder === 'number' && Number.isFinite(value.sortOrder)) item.sortOrder = value.sortOrder;
  return item;
}

function prepareCard(value: unknown): TodayCard {
  if (!isRecord(value)) throw new BackupRejected('shape');
  if (value.bucket !== 'today' && value.bucket !== 'heard') throw new BackupRejected('shape');
  const recording = optionalBlob(value.recording);
  const card: TodayCard = {
    id: text(value.id, 80),
    text: text(value.text, 500),
    bucket: value.bucket,
    order: finiteNumber(value.order),
    createdAt: finiteNumber(value.createdAt),
  };
  if (recording) card.recording = recording;
  if (typeof value.recordingMime === 'string' && allowedMime(value.recordingMime)) {
    card.recordingMime = value.recordingMime.trim().toLowerCase();
  }
  if (typeof value.recordingId === 'string' && value.recordingId.trim()) card.recordingId = value.recordingId.trim().slice(0, 80);
  if (typeof value.recordedText === 'string' && value.recordedText.trim()) card.recordedText = value.recordedText.trim().slice(0, 500);
  if (value.recordingReview === 'current' || value.recordingReview === 'needs-review') card.recordingReview = value.recordingReview;
  return card;
}

function prepareAnswer(value: unknown): AnswerBackClip {
  if (!isRecord(value) || typeof value.id !== 'string' || !answerIds.has(value.id as AnswerBackId)) {
    throw new BackupRejected('shape');
  }
  const recording = optionalBlob(value.recording);
  const clip: AnswerBackClip = {
    id: value.id as AnswerBackId,
    label: typeof value.label === 'string' && value.label.trim() ? value.label.trim().slice(0, 200) : value.id,
    updatedAt: finiteNumber(value.updatedAt ?? 0),
  };
  if (recording) clip.recording = recording;
  if (typeof value.recordingMime === 'string' && allowedMime(value.recordingMime)) {
    clip.recordingMime = value.recordingMime.trim().toLowerCase();
  }
  return clip;
}

function prepareTake(value: unknown): EnrollmentTake {
  if (!isRecord(value)) throw new BackupRejected('shape');
  return {
    embedding: embedding(value.embedding),
    peakDb: finiteNumber(value.peakDb),
    at: finiteNumber(value.at),
  };
}

function prepareEnrollment(value: unknown): EnrollmentRecord | null {
  if (value === null) return null;
  if (!isRecord(value)) throw new BackupRejected('shape');
  const record: EnrollmentRecord = { id: 'primary' };
  if (value.embedding !== undefined) record.embedding = embedding(value.embedding);
  if (value.takes !== undefined) {
    if (!Array.isArray(value.takes) || value.takes.length > BACKUP_MAX_TAKES) throw new BackupRejected('shape');
    record.takes = value.takes.map(prepareTake);
    record.sampleCount = record.takes.length;
  }
  if (value.threshold !== undefined) record.threshold = finiteNumber(value.threshold);
  if (typeof value.modelId === 'string' && value.modelId.trim()) record.modelId = value.modelId.trim().slice(0, 80);
  if (value.updatedAt !== undefined) record.updatedAt = finiteNumber(value.updatedAt);
  return record;
}

function safeRelativePath(value: string): string | undefined {
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 200) return undefined;
  if (trimmed.includes('..') || trimmed.includes('://') || trimmed.startsWith('/')) return undefined;
  if (!/^[\w./-]+$/.test(trimmed)) return undefined;
  return trimmed;
}

function finiteInRange(value: unknown, min: number, max: number): number {
  const number = finiteNumber(value);
  if (number < min || number > max) throw new BackupRejected('shape');
  return number;
}

function integerInRange(value: unknown, min: number, max: number): number {
  const number = finiteInRange(value, min, max);
  if (!Number.isInteger(number)) throw new BackupRejected('shape');
  return number;
}

function strictBool(value: unknown): boolean {
  if (typeof value !== 'boolean') throw new BackupRejected('shape');
  return value;
}

function boundedString(value: unknown, max: number): string {
  if (typeof value !== 'string') throw new BackupRejected('shape');
  return value.trim().slice(0, max);
}

function enumValue(value: unknown, allowed: Set<string>): string {
  if (typeof value !== 'string' || !allowed.has(value)) throw new BackupRejected('shape');
  return value;
}

function prepareCalibration(value: unknown): Prepared['settings']['calibration'] | null {
  if (value === null || value === undefined) return null;
  if (!isRecord(value)) throw new BackupRejected('shape');
  const allowed = new Set<string>([...calibrationNumbers, 'device']);
  for (const key of Object.keys(value)) {
    if (!allowed.has(key)) throw new BackupRejected('shape');
  }
  for (const key of calibrationNumbers) {
    if (!(key in value)) throw new BackupRejected('shape');
  }
  if (typeof value.device !== 'string') throw new BackupRejected('shape');
  const at = finiteNumber(value.at);
  if (at < 0 || at > Number.MAX_SAFE_INTEGER) throw new BackupRejected('shape');
  return {
    noiseFloorDb: finiteNumber(value.noiseFloorDb),
    haPeakDb: finiteNumber(value.haPeakDb),
    haMedianMs: finiteNumber(value.haMedianMs),
    marginDb: finiteNumber(value.marginDb),
    thresholdDb: finiteNumber(value.thresholdDb),
    at,
    device: value.device.trim().slice(0, 180),
  };
}

function rejectDuplicateIds(rows: { id: string }[]): void {
  const seen = new Set<string>();
  for (const row of rows) {
    if (seen.has(row.id)) throw new BackupRejected('shape');
    seen.add(row.id);
  }
}

function prepareSettings(value: unknown): Prepared['settings'] {
  if (!isRecord(value)) throw new BackupRejected('shape');
  const promptRecording = optionalBlob(value.promptRecording);
  const picked: Record<string, unknown> = {};
  if ('personName' in value) picked.personName = boundedString(value.personName, 80);
  if ('resultLine' in value) picked.resultLine = boundedString(value.resultLine, 300);
  if ('resultLineCustomized' in value) picked.resultLineCustomized = strictBool(value.resultLineCustomized);
  if ('responseMode' in value) picked.responseMode = enumValue(value.responseMode, modes);
  if ('listenMs' in value) picked.listenMs = finiteInRange(value.listenMs, BACKUP_LISTEN_MS.min, BACKUP_LISTEN_MS.max);
  if ('cycles' in value) picked.cycles = integerInRange(value.cycles, BACKUP_CYCLES.min, BACKUP_CYCLES.max);
  if ('itemsPerPage' in value) {
    picked.itemsPerPage = integerInRange(value.itemsPerPage, BACKUP_ITEMS_PER_PAGE.min, BACKUP_ITEMS_PER_PAGE.max);
  }
  if ('noiseSuppression' in value) picked.noiseSuppression = strictBool(value.noiseSuppression);
  if ('micPreset' in value) picked.micPreset = enumValue(value.micPreset, micPresets);
  if ('uiLang' in value) picked.uiLang = enumValue(value.uiLang, uiLangs);
  if ('audioDebug' in value) picked.audioDebug = strictBool(value.audioDebug);
  if ('voicePreference' in value) picked.voicePreference = enumValue(value.voicePreference, voicePreferences);
  if ('seededAt' in value) {
    const seededAt = finiteNumber(value.seededAt);
    if (seededAt < 0 || seededAt > Number.MAX_SAFE_INTEGER) throw new BackupRejected('shape');
    picked.seededAt = seededAt;
  }
  if ('badDayMode' in value) picked.badDayMode = strictBool(value.badDayMode);
  if ('photosEnabled' in value) picked.photosEnabled = strictBool(value.photosEnabled);
  if ('photoSize' in value) picked.photoSize = enumValue(value.photoSize, photoSizes);
  if ('callBellLongPressOnly' in value) picked.callBellLongPressOnly = strictBool(value.callBellLongPressOnly);
  if ('callBellVoiceHoldEnabled' in value) picked.callBellVoiceHoldEnabled = strictBool(value.callBellVoiceHoldEnabled);
  if ('yamnetEnabled' in value) picked.yamnetEnabled = strictBool(value.yamnetEnabled);
  if ('personalCheckEnabled' in value) picked.personalCheckEnabled = strictBool(value.personalCheckEnabled);
  if ('personalThresholdOffset' in value) {
    const offset = finiteNumber(value.personalThresholdOffset);
    picked.personalThresholdOffset = offset;
  }
  if (value.priorityLayout === 'preferences' || value.priorityLayout === 'needs') picked.priorityLayout = value.priorityLayout;
  if (Array.isArray(value.retiredSeedIds)) picked.retiredSeedIds = value.retiredSeedIds;
  if (Array.isArray(value.favoriteIds)) picked.favoriteIds = value.favoriteIds;
  if ('dailyDecision' in value) picked.dailyDecision = value.dailyDecision;
  if ('calibration' in value) {
    const calibration = prepareCalibration(value.calibration);
    if (calibration) picked.calibration = calibration;
  }
  if ('promptRecordingMime' in value && value.promptRecordingMime != null) {
    if (typeof value.promptRecordingMime !== 'string' || !allowedMime(value.promptRecordingMime)) {
      throw new BackupRejected('shape');
    }
  }
  const merged = mergeSettings(picked);
  if (promptRecording) merged.promptRecording = promptRecording;
  if (typeof value.promptRecordingMime === 'string' && allowedMime(value.promptRecordingMime)) {
    merged.promptRecordingMime = value.promptRecordingMime.trim().toLowerCase();
  }
  return merged;
}

export function parseBackup(text: string): Prepared {
  if (typeof text !== 'string' || text.length === 0 || text.length > BACKUP_MAX_BYTES) {
    throw new BackupRejected(text.length > BACKUP_MAX_BYTES ? 'size' : 'parse');
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new BackupRejected('parse');
  }
  if (!isRecord(parsed)) throw new BackupRejected('shape');
  if (parsed.schemaVersion !== BACKUP_SCHEMA_VERSION) throw new BackupRejected('schema');
  if (parsed.app !== 'nivad') throw new BackupRejected('schema');
  if (typeof parsed.exportedAt !== 'string' || parsed.exportedAt.length === 0 || parsed.exportedAt.length > 40) {
    throw new BackupRejected('shape');
  }
  if (!Array.isArray(parsed.items) || parsed.items.length > BACKUP_MAX_ITEMS) throw new BackupRejected('shape');
  if (!Array.isArray(parsed.todayCards) || parsed.todayCards.length > BACKUP_MAX_CARDS) throw new BackupRejected('shape');
  if (!Array.isArray(parsed.answerBacks) || parsed.answerBacks.length > 4) throw new BackupRejected('shape');
  const items = parsed.items.map(prepareItem);
  const todayCards = parsed.todayCards.map(prepareCard);
  const answerBacks = parsed.answerBacks.map(prepareAnswer);
  rejectDuplicateIds(items);
  rejectDuplicateIds(todayCards);
  rejectDuplicateIds(answerBacks);
  return {
    items,
    settings: prepareSettings(parsed.settings),
    todayCards,
    answerBacks,
    enrollment: prepareEnrollment(parsed.enrollment),
  };
}

export async function exportBackupJson(now = new Date()): Promise<string> {
  const [itemRows, settingsRow, cards, answers, enrollment] = await Promise.all([
    db.items.toArray(),
    db.settings.get('settings'),
    db.todayCards.toArray(),
    db.answerBacks.toArray(),
    db.enrollment.get('primary'),
  ]);
  const items = await Promise.all(itemRows.map((row) => exportItem(row)));
  const settings = await exportSettings(mergeSettings(settingsRow));
  const todayCards = await Promise.all(cards.map((card) => exportCard(card)));
  const answerBacks = await Promise.all(answers.map((clip) => exportAnswer(clip)));
  const document = {
    schemaVersion: BACKUP_SCHEMA_VERSION,
    exportedAt: now.toISOString(),
    app: 'nivad' as const,
    items,
    settings,
    todayCards,
    answerBacks,
    enrollment: enrollment ? exportEnrollment(enrollment) : null,
  };
  return JSON.stringify(document);
}

async function exportItem(row: StoredItem) {
  return omitUndefined({
    id: row.id,
    categoryId: row.categoryId,
    labelMr: row.labelMr,
    labelEn: row.labelEn,
    icon: row.icon,
    seedPhotoUrl: row.seedPhotoUrl,
    seedClipKey: row.seedClipKey,
    photo: await blobField(row.photo, row.photo?.type || 'image/jpeg'),
    recording: await blobField(row.recording, row.recordingMime),
    recordingMime: row.recordingMime,
    recordingId: row.recordingId,
    recordedText: row.recordedText,
    recordingReview: row.recordingReview,
    defaultOrder: row.defaultOrder,
    sortOrder: row.sortOrder,
    archived: row.archived === 1,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  });
}

async function exportSettings(row: Prepared['settings']) {
  return omitUndefined({
    personName: row.personName,
    resultLine: row.resultLine,
    resultLineCustomized: row.resultLineCustomized,
    responseMode: row.responseMode,
    listenMs: row.listenMs,
    cycles: row.cycles,
    itemsPerPage: row.itemsPerPage,
    noiseSuppression: row.noiseSuppression,
    micPreset: row.micPreset,
    uiLang: row.uiLang,
    audioDebug: row.audioDebug,
    voicePreference: row.voicePreference,
    seededAt: row.seededAt,
    badDayMode: row.badDayMode,
    photosEnabled: row.photosEnabled,
    photoSize: row.photoSize,
    callBellLongPressOnly: row.callBellLongPressOnly,
    callBellVoiceHoldEnabled: row.callBellVoiceHoldEnabled,
    yamnetEnabled: row.yamnetEnabled,
    personalCheckEnabled: row.personalCheckEnabled,
    personalThresholdOffset: row.personalThresholdOffset,
    calibration: row.calibration,
    promptRecording: await blobField(row.promptRecording, row.promptRecordingMime),
    promptRecordingMime: row.promptRecordingMime,
    priorityLayout: row.priorityLayout,
    favoriteIds: row.favoriteIds,
    retiredSeedIds: row.retiredSeedIds,
    dailyDecision: row.dailyDecision,
  });
}

async function exportCard(card: TodayCard) {
  return omitUndefined({
    id: card.id,
    text: card.text,
    bucket: card.bucket,
    order: card.order,
    createdAt: card.createdAt,
    recording: await blobField(card.recording, card.recordingMime),
    recordingMime: card.recordingMime,
    recordingId: card.recordingId,
    recordedText: card.recordedText,
    recordingReview: card.recordingReview,
  });
}

async function exportAnswer(clip: AnswerBackClip) {
  return omitUndefined({
    id: clip.id,
    label: clip.label,
    updatedAt: clip.updatedAt,
    recording: await blobField(clip.recording, clip.recordingMime),
    recordingMime: clip.recordingMime,
  });
}

function exportEnrollment(row: EnrollmentRecord) {
  return omitUndefined({
    embedding: row.embedding,
    takes: row.takes,
    threshold: row.threshold,
    modelId: row.modelId,
    sampleCount: row.sampleCount,
    updatedAt: row.updatedAt,
  });
}

export async function importBackup(text: string): Promise<void> {
  const prepared = parseBackup(text);
  try {
    await db.transaction('rw', [db.items, db.settings, db.todayCards, db.answerBacks, db.enrollment], async () => {
      await db.items.clear();
      if (prepared.items.length > 0) await db.items.bulkPut(prepared.items.map((item) => omitUndefined(item)));
      await db.settings.put(omitUndefined(prepared.settings));
      await db.todayCards.clear();
      if (prepared.todayCards.length > 0) await db.todayCards.bulkPut(prepared.todayCards.map((card) => omitUndefined(card)));
      await db.answerBacks.clear();
      if (prepared.answerBacks.length > 0) {
        await db.answerBacks.bulkPut(prepared.answerBacks.map((clip) => omitUndefined(clip)));
      }
      await db.enrollment.clear();
      if (prepared.enrollment) await db.enrollment.put(omitUndefined(prepared.enrollment));
    });
  } catch (error) {
    if (error instanceof BackupRejected) throw error;
    throw new BackupRejected('write');
  }
  rememberWrite();
}
