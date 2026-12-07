import { describe, expect, it } from 'vitest';
import {
  EMBED_DIM,
  EMBED_RATE,
  EMBED_SAMPLES,
  acousticEmbedding,
  computeLeaveOneOutThreshold,
  cosineSimilarity,
  leaveOneOutScores,
  topKCosineScore,
} from './acousticEmbed';

describe('acousticEmbedding', () => {
  it('builds a unit-length 975 ms log-mel vector', () => {
    expect(EMBED_SAMPLES / EMBED_RATE).toBeCloseTo(0.975);
    const tone = new Float32Array(EMBED_SAMPLES);
    for (let i = 0; i < tone.length; i += 1) {
      tone[i] = 0.2 * Math.sin((2 * Math.PI * 220 * i) / EMBED_RATE);
    }
    const vector = acousticEmbedding(tone);
    expect(vector).toHaveLength(EMBED_DIM);
    expect(vector.every((value) => Number.isFinite(value))).toBe(true);
    let energy = 0;
    for (const value of vector) energy += value * value;
    expect(energy).toBeCloseTo(1, 5);
    expect(cosineSimilarity(vector, vector)).toBeCloseTo(1, 5);
  });

  it('keeps a take out of its own top-k score', () => {
    const same = Float32Array.from([1, 0]);
    const other = Float32Array.from([0, 1]);
    const takes = [same, same, same, same, other];
    expect(topKCosineScore(other, takes, 3)).toBeCloseTo(1 / 3, 5);
    expect(topKCosineScore(other, takes, 3, 4)).toBeCloseTo(0, 5);
    const scores = leaveOneOutScores(takes);
    expect(scores[4]).toBeCloseTo(0, 5);
    expect(scores[0]).toBeCloseTo(1, 5);
  });

  it('requires five takes and excludes each take from its own references', () => {
    const axis = Float32Array.from([1, 0]);
    expect(() => computeLeaveOneOutThreshold([axis, axis, axis, axis])).toThrow(/Found 4/);
    const five = Array.from({ length: 5 }, () => axis);
    expect(computeLeaveOneOutThreshold(five)).toBeCloseTo(0.95, 5);
  });
});
