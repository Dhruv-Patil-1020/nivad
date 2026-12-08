/** Official YAMNet display names. A top class in this set is a reject. */
export const YAMNET_REJECT_CLASSES = [
  'Cough',
  'Throat clearing',
  'Sneeze',
  'Clapping',
  'Television',
  'Music',
] as const;

export const CASCADE_VERDICTS = {
  cough: 'खोकला: नाकारलं',
  tv: 'टीव्ही/संगीत: नाकारलं',
  other: 'दुसरा आवाज: नाकारलं',
  otherHa: 'दुसरा हा: नाकारलं',
  unavailable: 'गाळण उपलब्ध नाही',
  accept: 'हा: खूण केली',
} as const;

export type CascadeVerdict = (typeof CASCADE_VERDICTS)[keyof typeof CASCADE_VERDICTS];

const COUGH = new Set<string>(['Cough', 'Throat clearing', 'Sneeze']);
const TV = new Set<string>(['Television', 'Music']);
const OTHER_SOUND = new Set<string>(['Clapping']);

export type RejectKind = 'cough' | 'tv' | 'other';

export function rejectKind(label: string | null | undefined): RejectKind | null {
  if (!label) return null;
  if (COUGH.has(label)) return 'cough';
  if (TV.has(label)) return 'tv';
  if (OTHER_SOUND.has(label)) return 'other';
  return null;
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
  if (input.yamnetStatus === 'ready') {
    const kind = rejectKind(input.topClass);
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
  if (input.score < input.threshold) {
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
