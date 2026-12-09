import { describe, expect, it } from 'vitest';
import { FRAME_SAMPLES, LevelFramer } from './levelFramer';
import { rmsToDb } from './levelMeter';

describe('LevelFramer', () => {
  it('emits a 20 ms frame and keeps the sample clock moving', () => {
    const framer = new LevelFramer();
    const loud = new Float32Array(FRAME_SAMPLES).fill(0.5);
    const first = framer.push(loud, 1000);
    const second = framer.push(loud, 9000);
    expect(first).toHaveLength(1);
    expect(first[0]?.t).toBe(1000);
    expect(first[0]?.db).toBeCloseTo(rmsToDb(loud), 5);
    expect(first[0]?.crest).toBeCloseTo(1, 5);
    expect(second[0]?.t).toBe(1020);
    expect(framer.push(new Float32Array(FRAME_SAMPLES - 1), 1000)).toHaveLength(0);
  });
});
