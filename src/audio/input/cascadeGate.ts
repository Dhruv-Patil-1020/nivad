import { filterAdmissionAllowed } from './micFreshness';

/** Official YAMNet display names. A top class in this set is a reject. */
export const YAMNET_REJECT_CLASSES = [
  'Cough',
  'Throat clearing',
  'Sneeze',
  'Snort',
  'Clapping',
  'Knock',
  'Tap',
  'Door',
  'Alarm',
  'Alarm clock',
  'Crowd',
  'Chatter',
  'Television',
  'Music',
] as const;

/**
 * How far under the leave-one-out line still counts as the enrolled speaker
 * after YAMNet has already kept the burst. A wider gap is a different voice.
 * The enrolled synthetic mismatch sits about 0.04 under its line, so this
 * stays inside that gap.
 */
export const PERSONAL_CLEAR_MISS = 0.03;

export const CASCADE_VERDICTS = {
  cough: 'खोकला: नाकारलं',
  tv: 'टीव्ही/संगीत: नाकारलं',
  other: 'दुसरा आवाज: नाकारलं',
  otherHa: 'दुसरा हा: नाकारलं',
  unavailable: 'गाळण उपलब्ध नाही',
  accept: 'हा: खूण केली',
} as const;

export type CascadeVerdict = (typeof CASCADE_VERDICTS)[keyof typeof CASCADE_VERDICTS];

const COUGH = new Set<string>(['Cough', 'Throat clearing', 'Sneeze', 'Snort']);
const TV = new Set<string>(['Television', 'Music']);
const OTHER_SOUND = new Set<string>(['Clapping', 'Knock', 'Tap', 'Door', 'Alarm', 'Alarm clock', 'Crowd', 'Chatter']);

/** Human voices. A competitive one of these keeps a burst whose top label is Music. */
const VOCAL = new Set<string>([
  'Speech',
  'Child speech, kid speaking',
  'Conversation',
  'Narration, monologue',
  'Babbling',
  'Singing',
  'Choir',
  'Yodeling',
  'Chant',
  'Mantra',
  'Child singing',
  'Synthetic singing',
  'Rapping',
  'Humming',
  'Groan',
  'Grunt',
  'Whimper',
  'Vocal music',
]);

export type RejectKind = 'cough' | 'tv' | 'other';

export function rejectKind(label: string | null | undefined): RejectKind | null {
  if (!label) return null;
  if (COUGH.has(label)) return 'cough';
  if (TV.has(label)) return 'tv';
  if (OTHER_SOUND.has(label)) return 'other';
  return null;
}

/**
 * A steady low tone that YAMNet calls Music is a held vowel, not a tune.
 * A melody moves. Returns false when there is no clear pitch.
 */
export function steadyVoicedTone(samples: ArrayLike<number> | null | undefined, rate = 16_000): boolean {
  if (!samples || samples.length < 1_600) return false;
  const frame = 480;
  const hop = 160;
  const minLag = Math.round(rate / 280);
  const maxLag = Math.round(rate / 80);
  const voiced: number[] = [];
  for (let start = 0; start + frame <= samples.length; start += hop) {
    let energy = 0;
    for (let i = 0; i < frame; i += 1) {
      const value = samples[start + i] ?? 0;
      energy += value * value;
    }
    if (energy / frame < 1e-4) continue;
    let best = 0;
    let bestLag = 0;
    for (let lag = minLag; lag <= maxLag; lag += 1) {
      let sum = 0;
      const limit = frame - lag;
      for (let i = 0; i < limit; i += 1) sum += (samples[start + i] ?? 0) * (samples[start + i + lag] ?? 0);
      const norm = sum / energy;
      if (norm > best) {
        best = norm;
        bestLag = lag;
      }
    }
    if (best >= 0.55 && bestLag > 0) voiced.push(rate / bestLag);
  }
  if (voiced.length < 8) return false;
  const low = Math.min(...voiced);
  const high = Math.max(...voiced);
  const mid = voiced[Math.floor(voiced.length / 2)] ?? 0;
  return low >= 80 && high <= 280 && mid >= 80 && mid <= 280 && high / low <= 1.12;
}

function musicCarriesVoice(
  classes: readonly { label: string; score: number }[] | undefined,
  steadyVowel: boolean,
): boolean {
  if (steadyVowel) return true;
  const music = classes?.find((row) => row.label === 'Music');
  const musicScore = music?.score ?? 0;
  if (!classes || musicScore <= 0) return false;
  return classes.some(
    (row) => row.label !== 'Music' && VOCAL.has(row.label) && row.score >= 0.12 && row.score >= musicScore * 0.35,
  );
}

/** Top-label rejection, with the steady-vowel and vocal-class exceptions for Music. */
export function burstRejection(
  topClass: string | null | undefined,
  steadyVowel = false,
  classes?: readonly { label: string; score: number }[],
): RejectKind | null {
  const kind = rejectKind(topClass);
  if (kind === 'tv' && topClass === 'Music' && musicCarriesVoice(classes, steadyVowel)) return null;
  return kind;
}

export type CascadeInput = {
  /** `disabled` is the Settings-off path and must not use the fault rejection. */
  yamnetStatus: 'ready' | 'unavailable' | 'loading' | 'disabled';
  topClass: string | null;
  /** Layer 3 runs only when this is true and at least five takes are enrolled. */
  personalEnabled: boolean;
  enrolled: number;
  score: number | null;
  threshold: number | null;
  /** True when the slice is one steady voiced tone. Lets a Music label through. */
  steadyVowel?: boolean;
  /** Ranked YAMNet classes. Used when Music is the top label. */
  classes?: readonly { label: string; score: number }[];
};

export type CascadeDecision = {
  accepted: boolean;
  verdict: CascadeVerdict;
  ranLayer3: boolean;
  /** Layer 2 rejected, so the personal check did not run. */
  shortCircuited: boolean;
};

export type LongSoundInput = {
  yamnetEnabled: boolean;
  yamnetStatus: 'ready' | 'unavailable' | 'loading' | 'disabled';
  topClass: string | null;
  /** The long clock restarted inside a sustained noise bed. */
  noisyRoom: boolean;
};

/** A fresh long हा can ring. A reject class, a faulted filter, or an ongoing noise bed cannot. */
export function acceptLongSound(input: LongSoundInput): boolean {
  if (input.noisyRoom) return false;
  if (!input.yamnetEnabled || input.yamnetStatus === 'disabled') return true;
  if (input.yamnetStatus !== 'ready') return false;
  return rejectKind(input.topClass) === null;
}

export function decideCascade(input: CascadeInput): CascadeDecision {
  if (!filterAdmissionAllowed(input.yamnetStatus, input.yamnetStatus !== 'disabled')) {
    return { accepted: false, verdict: CASCADE_VERDICTS.unavailable, ranLayer3: false, shortCircuited: false };
  }
  if (input.yamnetStatus === 'ready') {
    const kind = burstRejection(input.topClass, input.steadyVowel === true, input.classes);
    if (kind === 'cough') {
      return { accepted: false, verdict: CASCADE_VERDICTS.cough, ranLayer3: false, shortCircuited: true };
    }
    if (kind === 'tv') {
      return { accepted: false, verdict: CASCADE_VERDICTS.tv, ranLayer3: false, shortCircuited: true };
    }
    if (kind === 'other') {
      return { accepted: false, verdict: CASCADE_VERDICTS.other, ranLayer3: false, shortCircuited: true };
    }
  }
  const layer3 =
    input.personalEnabled &&
    input.enrolled >= 5 &&
    input.score !== null &&
    input.threshold !== null &&
    Number.isFinite(input.score) &&
    Number.isFinite(input.threshold);
  if (!layer3 || input.score === null || input.threshold === null) {
    // Level-only bursts were noisy in a quiet room (37–39 in two minutes).
    // A fault or a model that is still loading must not open a choice.
    // `disabled` is the user turning the model off, so Level-1 still runs.
    if (input.yamnetStatus === 'unavailable' || input.yamnetStatus === 'loading') {
      return { accepted: false, verdict: CASCADE_VERDICTS.unavailable, ranLayer3: false, shortCircuited: false };
    }
    return { accepted: true, verdict: CASCADE_VERDICTS.accept, ranLayer3: false, shortCircuited: false };
  }
  if (input.score < input.threshold - PERSONAL_CLEAR_MISS) {
    return { accepted: false, verdict: CASCADE_VERDICTS.otherHa, ranLayer3: true, shortCircuited: false };
  }
  return { accepted: true, verdict: CASCADE_VERDICTS.accept, ranLayer3: true, shortCircuited: false };
}

/** Rolling cascade timings. Empty track reports 0. */
export class CascadeLatency {
  private readonly values: number[] = [];

  constructor(private readonly limit = 80) {}

  note(ms: number): void {
    if (!Number.isFinite(ms) || ms < 0) return;
    this.values.push(ms);
    const cap = this.limit > 0 ? this.limit : 1;
    while (this.values.length > cap) this.values.shift();
  }

  percentile(p: number): number {
    if (this.values.length === 0) return 0;
    const sorted = [...this.values].sort((a, b) => a - b);
    const index = Math.min(sorted.length - 1, Math.max(0, Math.ceil(p * sorted.length) - 1));
    return sorted[index] ?? 0;
  }

  p50(): number {
    return this.percentile(0.5);
  }

  p95(): number {
    return this.percentile(0.95);
  }
}
