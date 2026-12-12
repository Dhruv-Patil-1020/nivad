import type { LockoutReason, MicPreset } from '../../domain/types';

export type LevelFrame = { t: number; db: number; crest?: number };

export type DetectorEvent =
  | { type: 'burst'; start: number; end: number; peakDb: number }
  | { type: 'sustained'; start: number }
  | { type: 'longSound'; start: number }
  | { type: 'lockout'; start: number; reason: LockoutReason; detail: 'ambient_ceiling' | 'playback_chatter' }
  | { type: 'level'; db: number; thresholdDb: number };

export const detectorDefaults = {
  marginDb: 15,
  absMinDb: -55,
  /** 100 ms clicks stay under this. A short Lekha हा is only about 160 ms at the gate. */
  minBurstMs: 120,
  maxBurstMs: 1500,
  gapToleranceMs: 60,
  releaseMs: 120,
  /**
   * Once a vowel has risen this far above the gate, frames that fall back into
   * the bottom `vowelMarginDb` are the gap between हा bursts, not the vowel.
   * A flat hold never enters that band, so a long हा still reaches longSound.
   */
  vowelMarginDb: 6,
  vowelPeakDb: 12,
  /** A between-हा gap is only a gap when it has actually fallen out of a loud bed. */
  quietGapDb: -36,
  /** A new हा this far above the gap cancels the post-burst cooldown. */
  attackRearmDb: 8,
  /** How long the gap band must last before the burst closes. Shorter than a syllable, longer than a 40 ms dip. */
  softReleaseMs: 80,
  cooldownMs: 800,
  tailGuardMs: 400,
  quietAfterSustainedMs: 500,
  warmupMs: 300,
  floorWindowMs: 2000,
  /**
   * While a loud bed holds `sustained`, a हा can still rise out of it.
   * The bed is the 40th percentile of the previous 1.48 s, lagged 120 ms,
   * so the rise itself is not the floor. Fit on one bedroom (9 Dec 2026).
   * Not a claim about any other room.
   */
  tvBedWindowMs: 1480,
  tvBedLagMs: 120,
  tvBedPercentile: 0.4,
  tvBedMinFrames: 25,
  tvOnsetRiseDb: 7,
  tvOnsetFallDb: 2.5,
  tvOnsetReleaseMs: 80,
  tvOnsetMinMs: 200,
  tvOnsetMaxMs: 900,
  /** Mean |ΔdB| between 20 ms frames of the rise. A wiggly TV syllable is rougher. */
  tvOnsetRoughMax: 1.55,
  /** Peak/RMS of the 20 ms block. A breathy हा sits above the TV bed's crest. */
  tvOnsetCrestMin: 2.55,
  tvOnsetCrestMax: 6,
  tvOnsetMinCrestFrames: 8,
  /** Quiet rustle can crest like a vowel. A foreground हा on this set is louder. */
  tvOnsetPeakMinDb: -18,
  tvOnsetCooldownMs: 200,
  /** Near-field Close-Mic preset: requires both peak >= -16 dBFS and >= +12 dB SNR over live ambient floor. */
  closeMicMinPeakDb: -16,
  closeMicMinSnrDb: 12,
  /** Fail-closed ambient lockout defaults for quiet-room preset. */
  ambientCeilingDb: -35,
  ambientLockoutMs: 3000,
  nonListenBurstMinMs: 120,
  nonListenBurstWindowMs: 15_000,
  nonListenBurstCount: 3,
  nonListenHoldLockoutMs: 1500,
} as const;

export type DetectorOptions = {
  /** Fixed floor from calibration. Omit it and the floor adapts, with a warm-up. */
  noiseFloorDb?: number;
  marginDb?: number;
  /** Continuous above-threshold sound that emits `longSound`. Default 2000 ms. */
  longHaThresholdMs?: number;
  /** `'quiet_room'` (untouched default) or `'close_mic'` near-field hall preset. */
  preset?: MicPreset;
  /** Enable fail-closed `ambient_noise_lockout` detection (used by live bedside switch). */
  ambientLockout?: boolean;
  /** Override ambient noise ceiling in dBFS. Default `-35`. */
  ambientCeilingDb?: number;
  /** Override sustained ambient lockout duration in ms. Default `3000`. */
  ambientLockoutMs?: number;
  /** Experiment-only overrides. Omit them and the frozen bedside constants stay. */
  tvOnsetMinMs?: number;
  tvOnsetRoughMax?: number;
  tvOnsetRiseDb?: number;
  /** Skip roughness and crest. Used only by the matched onset experiment. */
  tvOnsetSkipShape?: boolean;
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
  private readonly preset: MicPreset;
  private readonly ambientLockout: boolean;
  private readonly ambientCeilingDb: number;
  private readonly ambientLockoutMs: number;
  private readonly tvOnsetMinMs: number;
  private readonly tvOnsetRoughMax: number;
  private readonly tvOnsetRiseDb: number;
  private readonly tvOnsetSkipShape: boolean;
  private lockedOut = false;
  private lockoutWhy: LockoutReason | null = null;
  private lockoutTracking = true;
  private ambientSamples: LevelFrame[] = [];
  private nlOrigin: number | null = null;
  private nlLastAbove: number | null = null;
  private nlBurstTimes: number[] = [];
  /** Independent of the burst/sustained clock. Null after a gap longer than 60 ms. */
  private longOrigin: number | null = null;
  private longLastAbove: number | null = null;
  private longSent = false;
  /** The long-hold clock started while a sustained noise bed was already open. */
  private longFromSustain = false;
  private armed = false;
  private playing = false;
  private playbackUntil = 0;
  /** Clip playback and browser speech are separate outputs. The tail starts only when the last one ends. */
  private readonly outputs = new Set<string>();
  private warmupOrigin: number | null = null;
  private phase: Phase = 'idle';
  private origin = 0;
  private peak = -90;
  private lastAbove = 0;
  private cooldownUntil = 0;
  private quietAt: number | null = null;
  /** Quietest frame since this vowel left its peak. Used only to recognise the next attack. */
  private dipMin = -90;
  private readonly samples: LevelFrame[] = [];
  /** Recent above-threshold levels used only for the TV-bed onset. */
  private bedFrames: LevelFrame[] = [];
  private onset: {
    start: number;
    lastHigh: number;
    peak: number;
    bed: number;
    frames: LevelFrame[];
  } | null = null;
  private onsetCoolUntil = 0;

  constructor(options: DetectorOptions = {}) {
    this.marginDb = options.marginDb ?? detectorDefaults.marginDb;
    this.fixedFloor = options.noiseFloorDb;
    this.warmupMs = options.noiseFloorDb === undefined ? detectorDefaults.warmupMs : 0;
    this.longHaThresholdMs = options.longHaThresholdMs ?? 2000;
    this.preset = options.preset ?? 'quiet_room';
    this.ambientLockout = options.ambientLockout === true;
    this.ambientCeilingDb = options.ambientCeilingDb ?? detectorDefaults.ambientCeilingDb;
    this.ambientLockoutMs = options.ambientLockoutMs ?? detectorDefaults.ambientLockoutMs;
    this.tvOnsetMinMs = options.tvOnsetMinMs ?? detectorDefaults.tvOnsetMinMs;
    this.tvOnsetRoughMax = options.tvOnsetRoughMax ?? detectorDefaults.tvOnsetRoughMax;
    this.tvOnsetRiseDb = options.tvOnsetRiseDb ?? detectorDefaults.tvOnsetRiseDb;
    this.tvOnsetSkipShape = options.tvOnsetSkipShape === true;
  }

  /** True while a burst or a TV-bed rise is still open. The listen window uses this to hold the current option. */
  candidateOpen(): boolean {
    return this.phase === 'open' || this.onset !== null;
  }

  setLockoutTracking(active: boolean): void {
    if (!active && this.lockoutTracking) {
      this.nlOrigin = null;
      this.nlLastAbove = null;
    }
    this.lockoutTracking = active;
  }

  isLockedOut(): boolean {
    return this.lockedOut;
  }

  lockoutReason(): LockoutReason | null {
    return this.lockoutWhy;
  }

  clearLockout(): void {
    this.lockedOut = false;
    this.lockoutWhy = null;
    this.ambientSamples = [];
    this.nlOrigin = null;
    this.nlLastAbove = null;
    this.nlBurstTimes = [];
  }

  arm(): void {
    if (this.lockedOut) return;
    this.armed = true;
  }

  disarm(): void {
    this.armed = false;
    this.clearOpen();
  }

  notifyPlaybackStart(_t: number, source = 'playback'): void {
    this.outputs.add(source);
    this.playing = true;
    this.playbackUntil = Number.POSITIVE_INFINITY;
    this.clearOpen();
  }

  notifyPlaybackEnd(t: number, source = 'playback'): void {
    this.outputs.delete(source);
    this.clearOpen();
    if (this.outputs.size > 0) {
      this.playing = true;
      this.playbackUntil = Number.POSITIVE_INFINITY;
      return;
    }
    this.playing = false;
    this.playbackUntil = t + detectorDefaults.tailGuardMs;
  }

  private clearOpen(): void {
    this.phase = 'idle';
    this.quietAt = null;
    this.longOrigin = null;
    this.longLastAbove = null;
    this.longSent = false;
    this.longFromSustain = false;
    this.onset = null;
    this.bedFrames = [];
    this.onsetCoolUntil = 0;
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
    const floor = this.floorDb();
    if (this.preset === 'close_mic') {
      return Math.max(floor + detectorDefaults.closeMicMinSnrDb, detectorDefaults.closeMicMinPeakDb);
    }
    return Math.max(floor + this.marginDb, detectorDefaults.absMinDb);
  }

  push(frame: LevelFrame): DetectorEvent[] {
    const thresholdDb = this.thresholdDb();
    const events: DetectorEvent[] = [{ type: 'level', db: frame.db, thresholdDb }];
    const isLive = this.live(frame.t);
    if (this.monitorLockout(frame, isLive, events)) return events;
    if (!isLive) return events;
    if (this.warming(frame)) {
      this.remember(frame, false);
      return events;
    }
    if (frame.db >= thresholdDb) this.above(frame, events, thresholdDb);
    else this.below(frame, events);
    return events;
  }

  private live(t: number): boolean {
    return !this.lockedOut && this.armed && !this.playing && t >= this.playbackUntil;
  }

  private closeMicEligible(peakDb: number): boolean {
    if (this.preset !== 'close_mic') return true;
    return (
      peakDb >= detectorDefaults.closeMicMinPeakDb &&
      peakDb - this.floorDb() >= detectorDefaults.closeMicMinSnrDb
    );
  }

  private tripLockout(
    t: number,
    detail: 'ambient_ceiling' | 'playback_chatter',
    events: DetectorEvent[],
  ): void {
    this.lockedOut = true;
    this.lockoutWhy = 'ambient_noise_lockout';
    this.disarm();
    events.push({ type: 'lockout', start: t, reason: 'ambient_noise_lockout', detail });
  }

  private closeNonListenBurst(now: number, events: DetectorEvent[]): boolean {
    if (this.nlOrigin === null || this.nlLastAbove === null) return false;
    const duration = this.nlLastAbove - this.nlOrigin;
    const start = this.nlOrigin;
    this.nlOrigin = null;
    this.nlLastAbove = null;
    if (duration < detectorDefaults.nonListenBurstMinMs) return false;
    this.nlBurstTimes.push(now);
    const cutoff = now - detectorDefaults.nonListenBurstWindowMs;
    while (this.nlBurstTimes.length > 0 && (this.nlBurstTimes[0] ?? 0) < cutoff) this.nlBurstTimes.shift();
    if (this.nlBurstTimes.length >= detectorDefaults.nonListenBurstCount) {
      this.tripLockout(start, 'playback_chatter', events);
      return true;
    }
    return false;
  }

  private monitorLockout(frame: LevelFrame, isLive: boolean, events: DetectorEvent[]): boolean {
    if (!this.ambientLockout || this.preset !== 'quiet_room' || this.lockedOut || !this.lockoutTracking) {
      return false;
    }
    if (isLive) {
      if (this.closeNonListenBurst(frame.t, events)) return true;
      this.ambientSamples.push(frame);
      const cutoff = frame.t - this.ambientLockoutMs;
      while (this.ambientSamples.length > 1 && (this.ambientSamples[1]?.t ?? Number.POSITIVE_INFINITY) <= cutoff) {
        this.ambientSamples.shift();
      }
      const first = this.ambientSamples[0];
      if (first && frame.t - first.t >= this.ambientLockoutMs - 1 && this.ambientSamples.length >= 20) {
        const medianDb = ranked(
          this.ambientSamples.map((sample) => sample.db),
          0.5,
        );
        if (medianDb >= this.ambientCeilingDb) {
          this.tripLockout(first.t, 'ambient_ceiling', events);
          return true;
        }
      }
      return false;
    }

    if (frame.db >= this.ambientCeilingDb) {
      if (this.nlOrigin === null) this.nlOrigin = frame.t;
      this.nlLastAbove = frame.t;
      if (frame.t - this.nlOrigin >= detectorDefaults.nonListenHoldLockoutMs) {
        this.tripLockout(this.nlOrigin, 'playback_chatter', events);
        return true;
      }
      return false;
    }
    if (this.nlOrigin !== null && this.nlLastAbove !== null) {
      const gap = frame.t - this.nlLastAbove;
      if (gap > detectorDefaults.gapToleranceMs && gap >= detectorDefaults.releaseMs) {
        return this.closeNonListenBurst(frame.t, events);
      }
    }
    return false;
  }

  private warming(frame: LevelFrame): boolean {
    if (this.warmupMs <= 0) return false;
    if (this.warmupOrigin === null) this.warmupOrigin = frame.t;
    return frame.t - this.warmupOrigin < this.warmupMs;
  }

  private above(frame: LevelFrame, events: DetectorEvent[], thresholdDb: number): void {
    this.noteLong(frame, events);
    if (this.phase === 'cooldown') {
      if (frame.t < this.cooldownUntil && !this.freshAttack(frame.db, thresholdDb)) return;
      this.phase = 'idle';
    }
    if (this.phase === 'sustained') {
      this.quietAt = null;
      this.trackTvBed(frame, events);
      this.remember(frame, true);
      return;
    }
    if (this.phase === 'open' && this.leftVowel(frame.db, thresholdDb)) {
      this.dipMin = Math.min(this.dipMin, frame.db);
      this.finishIfReleased(frame.t, events, detectorDefaults.softReleaseMs);
      this.remember(frame, true);
      return;
    }
    if (this.phase !== 'open') {
      this.phase = 'open';
      this.origin = frame.t;
      this.peak = frame.db;
      this.lastAbove = frame.t;
      this.dipMin = frame.db;
    } else {
      this.peak = Math.max(this.peak, frame.db);
      this.lastAbove = frame.t;
    }
    if (frame.t - this.origin >= detectorDefaults.maxBurstMs) {
      events.push({ type: 'sustained', start: this.origin });
      this.phase = 'sustained';
      this.quietAt = null;
      this.pushBed(frame);
      this.remember(frame, true);
      return;
    }
    this.pushBed(frame);
    this.remember(frame, true);
  }

  private below(frame: LevelFrame, events: DetectorEvent[]): void {
    this.noteLongGap(frame);
    if (this.phase === 'sustained') {
      this.onset = null;
      if (this.quietAt === null) this.quietAt = frame.t;
      else if (frame.t - this.quietAt >= detectorDefaults.quietAfterSustainedMs) {
        this.phase = 'idle';
        this.quietAt = null;
        this.longSent = false;
        this.bedFrames = [];
        this.onsetCoolUntil = 0;
      }
      this.remember(frame, false);
      return;
    }
    if (this.phase === 'cooldown') {
      this.dipMin = Math.min(this.dipMin, frame.db);
      if (frame.t >= this.cooldownUntil) this.phase = 'idle';
      this.remember(frame, false);
      return;
    }
    if (this.phase === 'open') {
      this.dipMin = Math.min(this.dipMin, frame.db);
      this.finishIfReleased(frame.t, events, detectorDefaults.releaseMs);
    }
    this.remember(frame, false);
  }

  /**
   * The gate is still crossed, but the level has fallen out of the vowel.
   * That is the bedside gap between two हा bursts. A continuous hold stays up
   * in the vowel, so it does not take this path.
   */
  private leftVowel(db: number, thresholdDb: number): boolean {
    // A loud bed has already lifted the gate. Splitting it would turn television into bursts.
    if (thresholdDb > detectorDefaults.quietGapDb) return false;
    return (
      this.peak >= thresholdDb + detectorDefaults.vowelPeakDb &&
      db < thresholdDb + detectorDefaults.vowelMarginDb &&
      db <= detectorDefaults.quietGapDb
    );
  }

  /** A distinct next हा, not a small bounce in the gap. */
  private freshAttack(db: number, thresholdDb: number): boolean {
    if (thresholdDb > detectorDefaults.quietGapDb) return false;
    return db >= thresholdDb + detectorDefaults.vowelMarginDb && db >= this.dipMin + detectorDefaults.attackRearmDb;
  }

  private finishIfReleased(t: number, events: DetectorEvent[], releaseMs: number): void {
    const gap = t - this.lastAbove;
    if (gap > detectorDefaults.gapToleranceMs && gap >= releaseMs) this.close(t, events);
  }

  private close(t: number, events: DetectorEvent[]): void {
    const duration = this.lastAbove - this.origin;
    if (duration >= detectorDefaults.minBurstMs && duration <= detectorDefaults.maxBurstMs) {
      if (!this.closeMicEligible(this.peak)) {
        this.phase = 'idle';
        this.longSent = false;
        this.bedFrames = [];
        this.onset = null;
        return;
      }
      events.push({ type: 'burst', start: this.origin, end: this.lastAbove, peakDb: this.peak });
      this.phase = 'cooldown';
      this.cooldownUntil = t + detectorDefaults.cooldownMs;
      // The next हा is a new utterance. Do not let these syllables add up to a long hold.
      this.longOrigin = null;
      this.longLastAbove = null;
      this.longSent = false;
      this.bedFrames = [];
      this.onset = null;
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
    this.bedFrames = [];
    this.onset = null;
  }

  /**
   * A continuous TV bed never falls through the gate, so `sustained` used to
   * swallow a हा that rose out of it. This stays in `sustained` and emits the
   * हा only. It does not restart the long-hold clock.
   */
  private trackTvBed(frame: LevelFrame, events: DetectorEvent[]): void {
    const fallDb = detectorDefaults.tvOnsetFallDb;
    if (this.onset) {
      this.onset.frames.push(frame);
      if (frame.db > this.onset.peak) this.onset.peak = frame.db;
      if (frame.db >= this.onset.bed + fallDb) {
        this.onset.lastHigh = frame.t;
        if (frame.t - this.onset.start > detectorDefaults.tvOnsetMaxMs) this.foldTvOnset(frame);
        return;
      }
      if (frame.t - this.onset.lastHigh >= detectorDefaults.tvOnsetReleaseMs) this.commitTvOnset(frame.t, events);
      return;
    }
    this.pushBed(frame);
    if (frame.t < this.onsetCoolUntil) return;
    const bed = this.tvBedDb(frame.t);
    if (bed == null) return;
    if (frame.db >= bed + this.tvOnsetRiseDb) {
      this.onset = { start: frame.t, lastHigh: frame.t, peak: frame.db, bed, frames: [frame] };
    }
  }

  private pushBed(frame: LevelFrame): void {
    this.bedFrames.push(frame);
    const cutoff = frame.t - detectorDefaults.tvBedWindowMs - detectorDefaults.tvBedLagMs;
    while (this.bedFrames.length > 1 && (this.bedFrames[0]?.t ?? 0) < cutoff) this.bedFrames.shift();
  }

  private tvBedDb(now: number): number | null {
    const newest = now - detectorDefaults.tvBedLagMs;
    const oldest = newest - detectorDefaults.tvBedWindowMs;
    const values: number[] = [];
    for (const sample of this.bedFrames) {
      if (sample.t >= oldest && sample.t <= newest) values.push(sample.db);
    }
    if (values.length < detectorDefaults.tvBedMinFrames) return null;
    return ranked(values, detectorDefaults.tvBedPercentile);
  }

  /** A long swell is the new bed, not a burst. */
  private foldTvOnset(frame: LevelFrame): void {
    const frames = this.onset?.frames ?? [];
    this.onset = null;
    this.onsetCoolUntil = frame.t + detectorDefaults.tvOnsetCooldownMs;
    for (const sample of frames) this.pushBed(sample);
  }

  private commitTvOnset(t: number, events: DetectorEvent[]): void {
    const onset = this.onset;
    this.onset = null;
    this.onsetCoolUntil = t + detectorDefaults.tvOnsetCooldownMs;
    if (!onset) return;
    const duration = onset.lastHigh - onset.start;
    if (duration < this.tvOnsetMinMs || duration > detectorDefaults.tvOnsetMaxMs) return;
    if (onset.peak - onset.bed < this.tvOnsetRiseDb) return;
    if (onset.peak < detectorDefaults.tvOnsetPeakMinDb) return;
    if (!this.closeMicEligible(onset.peak)) return;
    if (this.tvOnsetSkipShape) {
      events.push({ type: 'burst', start: onset.start, end: onset.lastHigh, peakDb: onset.peak });
      return;
    }
    const voiced = onset.frames.filter((sample) => sample.t <= onset.lastHigh);
    if (meanAbsStep(voiced) > this.tvOnsetRoughMax) return;
    const crest = medianCrest(voiced);
    if (crest == null) return;
    if (crest < detectorDefaults.tvOnsetCrestMin || crest > detectorDefaults.tvOnsetCrestMax) return;
    events.push({ type: 'burst', start: onset.start, end: onset.lastHigh, peakDb: onset.peak });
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
  return ranked(values, 0.2);
}

function ranked(values: number[], p: number): number {
  const sorted = [...values].sort((a, b) => a - b);
  const rank = Math.max(0, Math.ceil(p * sorted.length) - 1);
  return sorted[rank] ?? detectorDefaults.absMinDb;
}

function meanAbsStep(frames: LevelFrame[]): number {
  if (frames.length < 2) return Number.POSITIVE_INFINITY;
  let sum = 0;
  for (let i = 1; i < frames.length; i += 1) sum += Math.abs((frames[i]?.db ?? 0) - (frames[i - 1]?.db ?? 0));
  return sum / (frames.length - 1);
}

/** Upper median. Matches the 20 ms crest measured on the bedroom TV-on set. */
function medianCrest(frames: LevelFrame[]): number | null {
  if (frames.length < detectorDefaults.tvOnsetMinCrestFrames) return null;
  const crests: number[] = [];
  for (const frame of frames) {
    if (frame.crest == null || !Number.isFinite(frame.crest)) return null;
    crests.push(frame.crest);
  }
  crests.sort((a, b) => a - b);
  return crests[Math.floor(crests.length / 2)] ?? null;
}
