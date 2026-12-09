import type { LevelFrame } from './detector';
import { frameLevel } from './levelMeter';

/** 20 ms at 16 kHz. Matches the analyser poll the switch used before PCM framing. */
export const FRAME_SAMPLES = 320;

/**
 * Groups 16 kHz samples into 20 ms level frames.
 * Time advances with the audio, anchored to the first chunk's clock,
 * so a 2 s hold is 2 s of samples even when several chunks arrive together.
 */
export class LevelFramer {
  private held: number[] = [];
  private origin: number | null = null;
  private emitted = 0;

  push(samples: ArrayLike<number>, now = performance.now()): LevelFrame[] {
    const frames: LevelFrame[] = [];
    for (let i = 0; i < samples.length; i += 1) {
      this.held.push(samples[i] ?? 0);
      if (this.held.length < FRAME_SAMPLES) continue;
      const block = new Float32Array(this.held);
      this.held = [];
      if (this.origin === null) this.origin = now;
      const t = this.origin + (this.emitted / 16_000) * 1000;
      this.emitted += FRAME_SAMPLES;
      const level = frameLevel(block);
      frames.push({ t, db: level.db, crest: level.crest });
    }
    return frames;
  }
}
