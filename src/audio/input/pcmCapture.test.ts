import { describe, expect, it } from 'vitest';
import { ContiguousRing, RateConverter } from './pcmCapture';

describe('16 kHz capture helpers', () => {
  it('keeps the ring in time order after it wraps', () => {
    const ring = new ContiguousRing(4);
    ring.push(new Float32Array([1, 2, 3]));
    expect(Array.from(ring.contiguous())).toEqual([1, 2, 3]);
    ring.push(new Float32Array([4, 5]));
    expect(Array.from(ring.contiguous())).toEqual([2, 3, 4, 5]);
  });

  it('averages 48 kHz groups into 16 kHz and carries a partial group', () => {
    const converter = new RateConverter(48_000, 16_000);
    const first = converter.push(new Float32Array(128).fill(0.3));
    const second = converter.push(new Float32Array(128).fill(0.3));
    expect(first.length + second.length).toBe(85);
    expect(second[0]).toBeCloseTo(0.3, 5);
  });
});
