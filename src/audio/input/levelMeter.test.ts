import { describe, expect, it } from 'vitest';
import { visualLevel } from './levelMeter';

describe('visual level', () => {
  it('maps the distance above the noise floor onto 0–1 without using the detector threshold', () => {
    expect(visualLevel(-60, -60)).toBe(0);
    expect(visualLevel(-46, -60)).toBeCloseTo(0.5);
    expect(visualLevel(-32, -60)).toBe(1);
    expect(visualLevel(-80, -60)).toBe(0);
    expect(visualLevel(Number.NaN, -60)).toBe(0);
  });
});