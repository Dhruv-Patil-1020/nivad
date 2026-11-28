import { mr } from '../../domain/strings.mr';
import type { ResponseMode } from '../../domain/types';
import { detectorDefaults } from './detector';

export type HaBurst = { peakDb: number; durationMs: number };

export type CalibrationScore = {
  marginDb: number;
  thresholdDb: number;
  separationDb: number;
  haPeakDb: number;
  haMedianMs: number;
  warning?: string;
  recommendedMode: Extract<ResponseMode, 'voice' | 'voice-caregiver-confirm' | 'touch'>;
};

export function median(values: readonly number[]): number {
  if (values.length === 0) return detectorDefaults.absMinDb - detectorDefaults.marginDb;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) return sorted[mid] ?? 0;
  return ((sorted[mid - 1] ?? 0) + (sorted[mid] ?? 0)) / 2;
}

/** Floor is the median dB of the quiet frames. */
export function computeFloor(frames: readonly number[]): number {
  return median(frames);
}

function clamp(value: number, low: number, high: number): number {
  return Math.min(high, Math.max(low, value));
}

/**
 * margin = clamp((median peak − floor) / 2, 8, 18).
 * Separation under 10 dB is not distinct enough for unattended voice confirm.
 */
export function evaluate(haBursts: readonly HaBurst[], floor: number): CalibrationScore {
  const haPeakDb = median(haBursts.map((burst) => burst.peakDb));
  const haMedianMs = median(haBursts.map((burst) => burst.durationMs));
  const separationDb = haPeakDb - floor;
  const marginDb = clamp(separationDb / 2, 8, 18);
  const thresholdDb = Math.max(floor + marginDb, detectorDefaults.absMinDb);
  const score = { marginDb, thresholdDb, separationDb, haPeakDb, haMedianMs };
  if (separationDb < 10) {
    return {
      ...score,
      warning: mr['cal.warn'],
      recommendedMode: separationDb < 6 ? 'touch' : 'voice-caregiver-confirm',
    };
  }
  return { ...score, recommendedMode: 'voice' };
}
