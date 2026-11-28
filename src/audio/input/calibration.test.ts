import { describe, expect, it } from 'vitest';
import { mr } from '../../domain/strings.mr';
import { computeFloor, evaluate, median } from './calibration';

describe('calibration', () => {
  it('uses the median of the quiet frames as the floor', () => {
    expect(computeFloor([-61, -59, -70, -60])).toBe(-60.5);
    expect(median([-61, -59, -60])).toBe(-60);
  });

  it('clamps the margin to the middle of the separation', () => {
    const wide = evaluate([{ peakDb: -20, durationMs: 300 }], -60);
    expect(wide.separationDb).toBe(40);
    expect(wide.marginDb).toBe(18);
    expect(wide.thresholdDb).toBe(-42);
    expect(wide.recommendedMode).toBe('voice');
    expect(wide.warning).toBeUndefined();

    const mid = evaluate([{ peakDb: -40, durationMs: 280 }], -60);
    expect(mid.marginDb).toBe(10);
    expect(mid.recommendedMode).toBe('voice');
  });

  it('warns and recommends a safer mode when separation is under 10 dB', () => {
    const close = evaluate([{ peakDb: -52, durationMs: 200 }], -60);
    expect(close.separationDb).toBe(8);
    expect(close.warning).toBe(mr['cal.warn']);
    expect(close.recommendedMode).toBe('voice-caregiver-confirm');
    expect(close.marginDb).toBe(8);

    const buried = evaluate([{ peakDb: -56, durationMs: 200 }], -60);
    expect(buried.separationDb).toBe(4);
    expect(buried.recommendedMode).toBe('touch');
  });

  it('uses the median peak and the median duration', () => {
    const score = evaluate(
      [
        { peakDb: -30, durationMs: 200 },
        { peakDb: -10, durationMs: 400 },
        { peakDb: -20, durationMs: 300 },
      ],
      -60,
    );
    expect(score.haPeakDb).toBe(-20);
    expect(score.haMedianMs).toBe(300);
    expect(score.recommendedMode).toBe('voice');
  });
});
