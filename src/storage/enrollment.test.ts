import { beforeEach, describe, expect, it } from 'vitest';
import { db } from './db';
import {
  ENROLLMENT_ID,
  appendEnrollmentTake,
  clearEnrollment,
  deleteLastEnrollmentTake,
  effectiveThreshold,
  getEnrollment,
  saveNoiseFloor,
} from './enrollment';
import { getSettings, updateSettings } from './settings';

const axis = [1, 0];

beforeEach(async () => {
  await db.delete();
  await db.open();
});

describe('enrollment storage', () => {
  it('appends takes on the primary row and withholds a threshold before five', async () => {
    for (let i = 0; i < 4; i += 1) {
      await appendEnrollmentTake({ embedding: axis, peakDb: -12, at: i });
    }
    const early = await getEnrollment();
    expect(early?.id).toBe(ENROLLMENT_ID);
    expect(early?.sampleCount).toBe(4);
    expect(early?.threshold).toBeUndefined();
    const ready = await appendEnrollmentTake({ embedding: axis, peakDb: -12, at: 5 });
    expect(ready.sampleCount).toBe(5);
    expect(ready.threshold).toBeCloseTo(0.95, 5);
    expect(effectiveThreshold(ready, 0.1)).toBeCloseTo(1.05, 5);
  });

  it('deletes the last take and clears the row', async () => {
    for (let i = 0; i < 5; i += 1) {
      await appendEnrollmentTake({ embedding: axis, peakDb: -8, at: i });
    }
    const trimmed = await deleteLastEnrollmentTake();
    expect(trimmed?.sampleCount).toBe(4);
    expect(trimmed?.threshold).toBeUndefined();
    await clearEnrollment();
    await expect(getEnrollment()).resolves.toBeNull();
  });

  it('stops at 20 takes', async () => {
    for (let i = 0; i < 21; i += 1) {
      await appendEnrollmentTake({ embedding: [1, i], peakDb: -10, at: i });
    }
    const row = await getEnrollment();
    expect(row?.sampleCount).toBe(20);
    expect(row?.takes).toHaveLength(20);
  });

  it('saves a room floor without changing the response mode', async () => {
    await updateSettings({ responseMode: 'touch', personalThresholdOffset: 0.02, yamnetEnabled: false });
    const saved = await saveNoiseFloor([-42, -40, -41]);
    expect(saved.responseMode).toBe('touch');
    expect(saved.yamnetEnabled).toBe(false);
    expect(saved.personalThresholdOffset).toBeCloseTo(0.02);
    expect(saved.calibration?.noiseFloorDb).toBeCloseTo(-41);
    expect((await getSettings()).responseMode).toBe('touch');
    expect((await getSettings()).photosEnabled).toBe(false);
  });
});
