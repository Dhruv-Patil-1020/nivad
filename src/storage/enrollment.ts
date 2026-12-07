import { computeLeaveOneOutThreshold, MIN_ENROLLMENT_TAKES } from '../audio/input/acousticEmbed';
import { computeFloor } from '../audio/input/calibration';
import type { Calibration, EnrollmentRecord, EnrollmentTake, Settings } from '../domain/types';
import { db, omitUndefined, rememberWrite } from './db';
import { getSettings, updateSettings } from './settings';

export const ENROLLMENT_ID = 'primary';
export const ENROLLMENT_MODEL = 'acoustic-logmel-mfcc-v1';
export const MAX_ENROLLMENT_TAKES = 20;

export function enrollmentCount(record: EnrollmentRecord | null | undefined): number {
  if (!record) return 0;
  return record.takes?.length ?? record.sampleCount ?? 0;
}

function meanEmbedding(takes: EnrollmentTake[]): number[] | undefined {
  const first = takes[0]?.embedding;
  if (!first || first.length === 0) return undefined;
  const mean = new Float64Array(first.length);
  for (const take of takes) {
    for (let i = 0; i < mean.length; i += 1) mean[i] = (mean[i] ?? 0) + (take.embedding[i] ?? 0);
  }
  let sum = 0;
  for (let i = 0; i < mean.length; i += 1) {
    mean[i] = (mean[i] ?? 0) / takes.length;
    sum += (mean[i] ?? 0) ** 2;
  }
  const norm = Math.sqrt(sum) || 1;
  return Array.from(mean, (value) => value / norm);
}

export function recordFromTakes(takes: EnrollmentTake[], at = Date.now()): EnrollmentRecord {
  const sampleCount = takes.length;
  let threshold: number | undefined;
  if (sampleCount >= MIN_ENROLLMENT_TAKES) {
    threshold = computeLeaveOneOutThreshold(takes.map((take) => take.embedding));
  }
  return {
    id: ENROLLMENT_ID,
    takes,
    embedding: meanEmbedding(takes),
    threshold,
    modelId: ENROLLMENT_MODEL,
    sampleCount,
    updatedAt: at,
  };
}

export function effectiveThreshold(record: EnrollmentRecord | null | undefined, offset = 0): number | null {
  if (!record || record.threshold === undefined || enrollmentCount(record) < MIN_ENROLLMENT_TAKES) return null;
  const shift = Number.isFinite(offset) ? offset : 0;
  return record.threshold + shift;
}

export async function getEnrollment(): Promise<EnrollmentRecord | null> {
  const row = await db.enrollment.get(ENROLLMENT_ID);
  return row ?? null;
}

export async function saveEnrollment(takes: EnrollmentTake[]): Promise<EnrollmentRecord> {
  const kept = takes.slice(0, MAX_ENROLLMENT_TAKES);
  const next = recordFromTakes(kept);
  await db.enrollment.put(omitUndefined(next));
  rememberWrite();
  return next;
}

export async function appendEnrollmentTake(take: EnrollmentTake): Promise<EnrollmentRecord> {
  const next = await db.transaction('rw', db.enrollment, async () => {
    const current = await db.enrollment.get(ENROLLMENT_ID);
    const takes = [...(current?.takes ?? [])];
    if (takes.length >= MAX_ENROLLMENT_TAKES) return recordFromTakes(takes, current?.updatedAt);
    takes.push(take);
    const record = recordFromTakes(takes);
    await db.enrollment.put(omitUndefined(record));
    return record;
  });
  rememberWrite();
  return next;
}

export async function deleteLastEnrollmentTake(): Promise<EnrollmentRecord | null> {
  const next = await db.transaction('rw', db.enrollment, async () => {
    const current = await db.enrollment.get(ENROLLMENT_ID);
    const takes = [...(current?.takes ?? [])];
    if (takes.length === 0) {
      await db.enrollment.delete(ENROLLMENT_ID);
      return null;
    }
    takes.pop();
    if (takes.length === 0) {
      await db.enrollment.delete(ENROLLMENT_ID);
      return null;
    }
    const record = recordFromTakes(takes);
    await db.enrollment.put(omitUndefined(record));
    return record;
  });
  rememberWrite();
  return next;
}

export async function clearEnrollment(): Promise<void> {
  await db.enrollment.delete(ENROLLMENT_ID);
  rememberWrite();
}

/**
 * Store a 3 s room floor. The response mode is left as it was.
 */
export function calibrationWithFloor(current: Settings, noiseFloorDb: number, at = Date.now()): Calibration {
  const margin = current.calibration?.marginDb ?? 15;
  return {
    noiseFloorDb,
    haPeakDb: current.calibration?.haPeakDb ?? noiseFloorDb,
    haMedianMs: current.calibration?.haMedianMs ?? 0,
    marginDb: margin,
    thresholdDb: Math.max(noiseFloorDb + margin, -55),
    at,
    device: current.calibration?.device ?? '',
  };
}

export async function saveNoiseFloor(framesOrFloor: number | readonly number[]): Promise<Settings> {
  const noiseFloorDb = typeof framesOrFloor === 'number' ? framesOrFloor : computeFloor(framesOrFloor.length ? framesOrFloor : [-60]);
  const current = await getSettings();
  const device = typeof navigator === 'undefined' ? current.calibration?.device ?? '' : navigator.userAgent.slice(0, 180);
  const calibration = calibrationWithFloor(current, noiseFloorDb);
  return updateSettings({
    calibration: { ...calibration, device: device || calibration.device },
  });
}
