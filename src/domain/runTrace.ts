import type { FlowState, PendingLog } from './flow/events';
import type { FilterStatus, LockoutReason, MicPreset, ResponseMode, RunTrace, TraceOutcome } from './types';

export type RunDiagnostics = {
  mode: ResponseMode;
  filterStatus: FilterStatus;
  cascadeP50Ms?: number;
  boundaryMisses?: number;
  expiredPendingDecisions?: number;
  personalEnabled?: boolean;
  personalEnrolled?: number;
  micPreset?: MicPreset;
  lockoutReason?: LockoutReason;
  mic?: RunTrace['mic'];
};

/**
 * `eligibleListeningMs` and `gatedMs` are not stored.
 * Counting frames would invent time across STOP, playback, confirm, and mic transfer.
 * They stay absent until a monotonic interval ledger can attribute those stretches once.
 */

export type OpenRun = {
  runId: string;
  startedAt: number;
  retries: number;
  ignoredConfirmSounds: number;
  mode: ResponseMode;
  filterStatus: FilterStatus;
  cascadeP50Ms?: number;
  boundaryMisses?: number;
  expiredPendingDecisions?: number;
  personalEnabled?: boolean;
  personalEnrolled?: number;
  micPreset?: MicPreset;
  lockoutReason?: LockoutReason;
  mic?: RunTrace['mic'];
  countedLogKey: string | null;
  ignoreLogKey: string | null;
};

const running = new Set<FlowState['kind']>(['prompt', 'scan', 'possible', 'readback', 'confirm', 'somethingElse']);

function isRunning(state: FlowState): boolean {
  return running.has(state.kind);
}

function pendingOf(state: FlowState): PendingLog | null {
  if (state.kind === 'scan' || state.kind === 'paused' || state.kind === 'result' || state.kind === 'callBell') {
    return state.pendingLog ?? null;
  }
  return null;
}

function logKey(state: FlowState): string | null {
  const pending = pendingOf(state);
  if (!pending) return null;
  const index = 'index' in state ? state.index : '';
  const page = 'page' in state ? state.page : '';
  const cycle = 'cycle' in state ? state.cycle : '';
  return `${state.kind}:${pending.outcome}:${pending.itemId}:${pending.method}:${index}:${page}:${cycle}`;
}

function terminalOutcome(state: FlowState): TraceOutcome | null {
  if (state.kind === 'stopped') return 'stopped';
  if (state.kind === 'error') return 'error';
  if (state.kind === 'result' && state.pendingLog?.outcome === 'confirmed') return 'confirmed';
  if (state.kind === 'callBell') return 'call-bell';
  if (pendingOf(state)?.outcome === 'unconfirmed-timeout') return 'unconfirmed-timeout';
  if (state.kind === 'paused' || state.kind === 'categoryExhausted') return 'paused';
  return null;
}

function measuredP50(value: number | undefined): number | undefined {
  if (value === undefined || !Number.isFinite(value) || value <= 0) return undefined;
  return value;
}

function start(now: number, diagnostics: RunDiagnostics, runId: string): OpenRun {
  const cascadeP50Ms = measuredP50(diagnostics.cascadeP50Ms);
  return {
    runId,
    startedAt: now,
    retries: 0,
    ignoredConfirmSounds: 0,
    mode: diagnostics.mode,
    filterStatus: diagnostics.filterStatus,
    ...(cascadeP50Ms !== undefined ? { cascadeP50Ms } : {}),
    ...(diagnostics.boundaryMisses !== undefined ? { boundaryMisses: diagnostics.boundaryMisses } : {}),
    ...(diagnostics.expiredPendingDecisions !== undefined
      ? { expiredPendingDecisions: diagnostics.expiredPendingDecisions }
      : {}),
    ...(diagnostics.personalEnabled !== undefined ? { personalEnabled: diagnostics.personalEnabled } : {}),
    ...(diagnostics.personalEnrolled !== undefined ? { personalEnrolled: diagnostics.personalEnrolled } : {}),
    ...(diagnostics.micPreset !== undefined ? { micPreset: diagnostics.micPreset } : {}),
    ...(diagnostics.lockoutReason !== undefined ? { lockoutReason: diagnostics.lockoutReason } : {}),
    ...(diagnostics.mic ? { mic: diagnostics.mic } : {}),
    countedLogKey: null,
    ignoreLogKey: null,
  };
}

function touch(open: OpenRun, state: FlowState, diagnostics: RunDiagnostics): OpenRun {
  const cascadeP50Ms = measuredP50(diagnostics.cascadeP50Ms) ?? open.cascadeP50Ms;
  const next: OpenRun = {
    ...open,
    mode: diagnostics.mode,
    filterStatus: diagnostics.filterStatus,
    ignoredConfirmSounds:
      state.kind === 'confirm'
        ? Math.max(open.ignoredConfirmSounds, state.ignoredConfirmSounds)
        : open.ignoredConfirmSounds,
  };
  if (cascadeP50Ms !== undefined) next.cascadeP50Ms = cascadeP50Ms;
  if (diagnostics.boundaryMisses !== undefined) next.boundaryMisses = diagnostics.boundaryMisses;
  if (diagnostics.expiredPendingDecisions !== undefined) {
    next.expiredPendingDecisions = diagnostics.expiredPendingDecisions;
  }
  if (diagnostics.personalEnabled !== undefined) next.personalEnabled = diagnostics.personalEnabled;
  if (diagnostics.personalEnrolled !== undefined) next.personalEnrolled = diagnostics.personalEnrolled;
  if (diagnostics.micPreset !== undefined) next.micPreset = diagnostics.micPreset;
  if (diagnostics.lockoutReason !== undefined) next.lockoutReason = diagnostics.lockoutReason;
  else if (open.lockoutReason !== undefined) next.lockoutReason = open.lockoutReason;
  if (diagnostics.mic) next.mic = diagnostics.mic;
  return next;
}

function toTrace(open: OpenRun, now: number, outcome: TraceOutcome): RunTrace {
  const trace: RunTrace = {
    id: open.runId,
    runId: open.runId,
    startedAt: open.startedAt,
    endedAt: now,
    elapsedMs: Math.max(0, now - open.startedAt),
    outcome,
    mode: open.mode,
    filterStatus: open.filterStatus,
    retries: open.retries,
    ignoredConfirmSounds: open.ignoredConfirmSounds,
  };
  if (open.cascadeP50Ms !== undefined) trace.cascadeP50Ms = open.cascadeP50Ms;
  if (open.boundaryMisses !== undefined) trace.boundaryMisses = open.boundaryMisses;
  if (open.expiredPendingDecisions !== undefined) trace.expiredPendingDecisions = open.expiredPendingDecisions;
  if (open.personalEnabled !== undefined) trace.personalEnabled = open.personalEnabled;
  if (open.personalEnrolled !== undefined) trace.personalEnrolled = open.personalEnrolled;
  if (open.micPreset !== undefined) trace.micPreset = open.micPreset;
  if (open.lockoutReason !== undefined) trace.lockoutReason = open.lockoutReason;
  if (open.mic) trace.mic = open.mic;
  return trace;
}

/**
 * Fold one flow state into the open bedside run.
 * Rejected and unsure answers increment `retries` and keep the run open.
 * A timeout closes an incomplete run. The scan that continues afterwards is a new run
 * and does not reuse the timeout as a completion time.
 */
export function advanceRun(
  open: OpenRun | null,
  state: FlowState,
  now: number,
  diagnostics: RunDiagnostics,
  nextId: () => string = () => crypto.randomUUID(),
): { open: OpenRun | null; finished: RunTrace | null } {
  const key = logKey(state);
  const outcome = terminalOutcome(state);
  let current = open;

  if (!current) {
    if (!isRunning(state)) return { open: null, finished: null };
    current = start(now, diagnostics, nextId());
  }

  if (current.ignoreLogKey && key === current.ignoreLogKey) {
    return { open: touch(current, state, diagnostics), finished: null };
  }

  current = touch(current, state, diagnostics);
  const pending = pendingOf(state);
  if (!outcome) {
    if ((pending?.outcome === 'rejected' || pending?.outcome === 'unsure') && key && current.countedLogKey !== key) {
      current = { ...current, retries: current.retries + 1, countedLogKey: key };
    }
    return { open: current, finished: null };
  }

  const finished = toTrace(current, now, outcome);
  if (outcome === 'unconfirmed-timeout' && isRunning(state)) {
    const next = start(now, diagnostics, nextId());
    return { open: { ...next, ignoreLogKey: key }, finished };
  }
  return { open: null, finished };
}
