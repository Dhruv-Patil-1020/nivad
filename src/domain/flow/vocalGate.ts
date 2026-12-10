/** A late classification may finish only inside this cap. It never waits longer. */
export const MAX_PENDING_DECISION_MS = 500;

/** Playback keeps the mic closed for this long after the clip actually ends. */
export const PLAYBACK_TAIL_MS = 400;

/** Inclusive deadline. `now <= startedAt + cap` may still be admitted. */
export function pendingDeadlineAt(startedAt: number, capMs = MAX_PENDING_DECISION_MS): number {
  return startedAt + capMs;
}

/**
 * Admission rule for a pending classification.
 * `now <= deadlineAt` (elapsed <= 500 ms) stays eligible.
 * `now > deadlineAt` (elapsed >= 501 ms) is expired even if the timer callback is still queued.
 */
export function pendingSoundEligible(
  pending: boolean,
  deadlineAt: number | undefined,
  at: number | undefined,
): boolean {
  if (!pending) return true;
  if (deadlineAt === undefined || at === undefined) return false;
  return at <= deadlineAt;
}

export type VocalTag = {
  sessionId: string;
  micEpoch: number;
  cycle: number;
  windowId: string;
  optionId: string;
  eventId: string;
  captureStart: number;
  captureEnd: number;
};

export type VocalPhase = 'listening' | 'pending' | 'speaking' | 'playback' | 'confirm' | 'stopped' | 'other';

export type VocalGate = {
  sessionId: string;
  micEpoch: number;
  phase: VocalPhase;
  windowId: string;
  optionId: string;
  consumed: ReadonlySet<string>;
  /** Monotonic absolute deadline while `phase` is `pending`. */
  deadlineAt?: number;
};

export type VocalReject =
  | 'duplicate'
  | 'stopped'
  | 'mic-transfer'
  | 'playback'
  | 'confirm'
  | 'stale-window'
  | 'wrong-option'
  | 'expired';

export function listenWindowId(part: {
  level: string;
  categoryIndex: number;
  page: number;
  index: number;
  cycle: number;
}): string {
  return `${part.level}:${part.categoryIndex}:${part.page}:${part.index}:${part.cycle}`;
}

/** A vocal result may select only the option that was open when its onset began. */
export function admitVocal(
  tag: VocalTag,
  gate: VocalGate,
  now?: number,
): { ok: true } | { ok: false; reason: VocalReject } {
  if (gate.consumed.has(tag.eventId)) return { ok: false, reason: 'duplicate' };
  if (gate.phase === 'stopped') return { ok: false, reason: 'stopped' };
  if (tag.sessionId !== gate.sessionId || tag.micEpoch !== gate.micEpoch) return { ok: false, reason: 'mic-transfer' };
  if (gate.phase === 'playback' || gate.phase === 'speaking') return { ok: false, reason: 'playback' };
  if (gate.phase === 'confirm') return { ok: false, reason: 'confirm' };
  if (gate.phase === 'pending' && gate.deadlineAt !== undefined && !pendingSoundEligible(true, gate.deadlineAt, now)) {
    return { ok: false, reason: 'expired' };
  }
  if (gate.phase !== 'listening' && gate.phase !== 'pending') return { ok: false, reason: 'stale-window' };
  if (tag.windowId !== gate.windowId || tag.cycle !== Number(gate.windowId.split(':').at(-1))) {
    return { ok: false, reason: 'stale-window' };
  }
  if (tag.optionId !== gate.optionId) return { ok: false, reason: 'wrong-option' };
  return { ok: true };
}
