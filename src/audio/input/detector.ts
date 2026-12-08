export type LevelFrame = { t: number; db: number };

export type DetectorEvent =
  | { type: 'burst'; start: number; end: number; peakDb: number }
  | { type: 'sustained'; start: number }
  | { type: 'longSound'; start: number }
  | { type: 'level'; db: number; thresholdDb: number };

export const detectorDefaults = {
  marginDb: 15,
  absMinDb: -55,
  minBurstMs: 150,
  maxBurstMs: 1500,
  gapToleranceMs: 60,
  releaseMs: 120,
  cooldownMs: 800,
  tailGuardMs: 400,
  quietAfterSustainedMs: 500,
  warmupMs: 300,
  floorWindowMs: 2000,
} as const;

export type DetectorOptions = {
  /** Fixed floor from calibration. Omit it and the floor adapts, with a warm-up. */
  noiseFloorDb?: number;
  marginDb?: number;
  /** Continuous above-threshold sound that emits `longSound`. Default 2000 ms. */
  longHaThresholdMs?: number;
};

type Phase = 'idle' | 'open' | 'cooldown' | 'sustained';

/**
 * Pure vocal switch. Frames are `{t, db}` in milliseconds and dBFS.
 * No browser APIs. Playback gating uses the timestamps passed in.
 */
export class VocalDetector {
  private readonly marginDb: number;
  private readonly warmupMs: number;
  private readonly fixedFloor: number | undefined;
  private readonly longHaThresholdMs: number;
  /** Independent of the burst/sustained clock. Null after a gap longer than 60 ms. */
  private longOrigin: number | null = null;
  private longLastAbove: number | null = null;
  private longSent = false;
  /** The long-hold clock started while a sustained noise bed was already open. */
  private longFromSustain = false;
  private armed = false;
  private playing = false;
  private playbackUntil = 0;
  private warmupOrigin: number | null = null;
  private phase: Phase = 'idle';
  private origin = 0;
  private peak = -90;
  private lastAbove = 0;
  private cooldownUntil = 0;
  private quietAt: number | null = null;
  private readonly samples: LevelFrame[] = [];

  constructor(options: DetectorOptions = {}) {
    this.marginDb = options.marginDb ?? detectorDefaults.marginDb;
    this.fixedFloor = options.noiseFloorDb;
    this.warmupMs = options.noiseFloorDb === undefined ? detectorDefaults.warmupMs : 0;
    this.longHaThresholdMs = options.longHaThresholdMs ?? 2000;
  }

  arm(): void {
    this.armed = true;
  }

  disarm(): void {
    this.armed = false;
    this.phase = 'idle';
    this.quietAt = null;
    this.longOrigin = null;
    this.longLastAbove = null;
    this.longSent = false;
    this.longFromSustain = false;
  }

  notifyPlaybackStart(_t: number): void {
    this.playing = true;
    this.playbackUntil = Number.POSITIVE_INFINITY;
    this.phase = 'idle';
    this.quietAt = null;
    this.longOrigin = null;
    this.longLastAbove = null;
    this.longSent = false;
    this.longFromSustain = false;
  }

  notifyPlaybackEnd(t: number): void {
    this.playing = false;
    this.playbackUntil = t + detectorDefaults.tailGuardMs;
    this.phase = 'idle';
    this.quietAt = null;
    this.longOrigin = null;
    this.longLastAbove = null;
    this.longSent = false;
    this.longFromSustain = false;
  }

  /** A later long clock inside a sustained bed is room noise, not a fresh हा. */
  environmentalHold(): boolean {
    return this.longFromSustain;
  }

  floorDb(): number {
    if (this.fixedFloor !== undefined) return this.fixedFloor;
    if (this.samples.length === 0) return detectorDefaults.absMinDb - this.marginDb;
    return percentile20(this.samples.map((sample) => sample.db));
  }

  thresholdDb(): number {
    return Math.max(this.floorDb() + this.marginDb, detectorDefaults.absMinDb);
  }

  push(frame: LevelFrame): DetectorEvent[] {
    const thresholdDb = this.thresholdDb();
    const events: DetectorEvent[] = [{ type: 'level', db: frame.db, thresholdDb }];
    if (!this.live(frame.t)) return events;
    if (this.warming(frame)) {
      this.remember(frame, false);
      return events;
    }
    if (frame.db >= thresholdDb) this.above(frame, events);
    else this.below(frame, events);
    return events;
  }

  private live(t: number): boolean {
    return this.armed && !this.playing && t >= this.playbackUntil;
  }

  private warming(frame: LevelFrame): boolean {
    if (this.warmupMs <= 0) return false;
    if (this.warmupOrigin === null) this.warmupOrigin = frame.t;
    return frame.t - this.warmupOrigin < this.warmupMs;
  }

  private above(frame: LevelFrame, events: DetectorEvent[]): void {
    this.noteLong(frame, events);
    if (this.phase === 'cooldown') {
      if (frame.t < this.cooldownUntil) return;
      this.phase = 'idle';
    }
    if (this.phase === 'sustained') {
      this.quietAt = null;
      this.remember(frame, true);
      return;
    }
    if (this.phase !== 'open') {
      this.phase = 'open';
      this.origin = frame.t;
      this.peak = frame.db;
      this.lastAbove = frame.t;
    } else {
      this.peak = Math.max(this.peak, frame.db);
      this.lastAbove = frame.t;
    }
    if (frame.t - this.origin >= detectorDefaults.maxBurstMs) {
      events.push({ type: 'sustained', start: this.origin });
      this.phase = 'sustained';
      this.quietAt = null;
      this.remember(frame, true);
      return;
    }
    this.remember(frame, true);
  }

  private below(frame: LevelFrame, events: DetectorEvent[]): void {
    this.noteLongGap(frame);
    if (this.phase === 'sustained') {
      if (this.quietAt === null) this.quietAt = frame.t;
      else if (frame.t - this.quietAt >= detectorDefaults.quietAfterSustainedMs) {
        this.phase = 'idle';
        this.quietAt = null;
        this.longSent = false;
      }
      this.remember(frame, false);
      return;
    }
    if (this.phase === 'cooldown') {
      if (frame.t >= this.cooldownUntil) this.phase = 'idle';
      this.remember(frame, false);
      return;
    }
    if (this.phase === 'open') {
      const gap = frame.t - this.lastAbove;
      if (gap > detectorDefaults.gapToleranceMs && gap >= detectorDefaults.releaseMs) {
        this.close(frame.t, events);
      }
    }
    this.remember(frame, false);
  }

  private close(t: number, events: DetectorEvent[]): void {
    const duration = this.lastAbove - this.origin;
    if (duration >= detectorDefaults.minBurstMs && duration <= detectorDefaults.maxBurstMs) {
      events.push({ type: 'burst', start: this.origin, end: this.lastAbove, peakDb: this.peak });
      this.phase = 'cooldown';
      this.cooldownUntil = t + detectorDefaults.cooldownMs;
      return;
    }
    if (duration > detectorDefaults.maxBurstMs) {
      events.push({ type: 'sustained', start: this.origin });
      this.phase = 'sustained';
      this.quietAt = null;
      return;
    }
    this.phase = 'idle';
    this.longSent = false;
  }

  /** Continuous-hold clock. A gap longer than 60 ms starts it over. */
  private noteLong(frame: LevelFrame, events: DetectorEvent[]): void {
    if (this.longOrigin === null) {
      this.longOrigin = frame.t;
      this.longSent = false;
      this.longFromSustain = this.phase === 'sustained';
    }
    this.longLastAbove = frame.t;
    if (this.longSent) return;
    if (frame.t - this.longOrigin < this.longHaThresholdMs) return;
    this.longSent = true;
    events.push({ type: 'longSound', start: this.longOrigin });
  }

  private noteLongGap(frame: LevelFrame): void {
    if (this.longLastAbove === null) return;
    if (frame.t - this.longLastAbove <= detectorDefaults.gapToleranceMs) return;
    this.longOrigin = null;
    this.longLastAbove = null;
    this.longSent = false;
  }

  /**
   * Quiet frames feed the floor. Above-threshold frames stay out through the
   * long-sound decision, then a level that keeps going is treated as the new room.
   */
  private remember(frame: LevelFrame, above: boolean): void {
    if (this.fixedFloor !== undefined) return;
    if (above && this.floorHeld(frame.t)) return;
    this.samples.push(frame);
    const cutoff = frame.t - detectorDefaults.floorWindowMs;
    while (this.samples.length > 0 && (this.samples[0]?.t ?? 0) < cutoff) this.samples.shift();
  }

  /** Freeze only long enough for a real hold to reach longSound. */
  private floorHeld(t: number): boolean {
    if (this.longOrigin === null) return true;
    return t - this.longOrigin < this.longHaThresholdMs;
  }
}

function percentile20(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const rank = Math.max(0, Math.ceil(0.2 * sorted.length) - 1);
  return sorted[rank] ?? detectorDefaults.absMinDb;
}
