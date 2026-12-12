import type { RunTrace } from '../domain/types';
import { db, omitUndefined, rememberWrite } from './db';

/** Latest bedside runs kept on this phone. Older rows are dropped. */
export const TRACE_CAP = 30;

const outcomes = new Set<RunTrace['outcome']>([
  'confirmed',
  'rejected',
  'unsure',
  'unconfirmed-timeout',
  'paused',
  'stopped',
  'call-bell',
  'error',
]);

const modes = new Set<RunTrace['mode']>(['voice', 'voice-caregiver-confirm', 'touch', 'caregiver', 'partner']);
const filters = new Set<RunTrace['filterStatus']>(['ready', 'disabled', 'unavailable']);
const micPresets = new Set<NonNullable<RunTrace['micPreset']>>(['quiet_room', 'close_mic']);
const lockoutReasons = new Set<NonNullable<RunTrace['lockoutReason']>>(['ambient_noise_lockout']);

/** Keep only the redacted fields. Extra stored keys are dropped on export. */
export function redactTrace(row: RunTrace): RunTrace {
  const trace: RunTrace = {
    id: row.runId,
    runId: row.runId,
    startedAt: row.startedAt,
    endedAt: row.endedAt,
    elapsedMs: row.elapsedMs,
    outcome: row.outcome,
    mode: row.mode,
    filterStatus: row.filterStatus,
    retries: row.retries,
    ignoredConfirmSounds: row.ignoredConfirmSounds,
  };
  if (row.cascadeP50Ms !== undefined) trace.cascadeP50Ms = row.cascadeP50Ms;
  if (row.boundaryMisses !== undefined) trace.boundaryMisses = row.boundaryMisses;
  if (row.expiredPendingDecisions !== undefined) trace.expiredPendingDecisions = row.expiredPendingDecisions;
  if (row.personalEnabled !== undefined) trace.personalEnabled = row.personalEnabled;
  if (row.personalEnrolled !== undefined) trace.personalEnrolled = row.personalEnrolled;
  if (row.micPreset !== undefined && micPresets.has(row.micPreset)) trace.micPreset = row.micPreset;
  if (row.lockoutReason !== undefined && lockoutReasons.has(row.lockoutReason)) trace.lockoutReason = row.lockoutReason;
  if (row.mic) trace.mic = { ...row.mic };
  return trace;
}

function accept(trace: RunTrace): boolean {
  return (
    trace.runId.length > 0 &&
    trace.runId.length <= 80 &&
    Number.isFinite(trace.startedAt) &&
    Number.isFinite(trace.endedAt) &&
    Number.isFinite(trace.elapsedMs) &&
    trace.elapsedMs >= 0 &&
    outcomes.has(trace.outcome) &&
    modes.has(trace.mode) &&
    filters.has(trace.filterStatus) &&
    Number.isInteger(trace.retries) &&
    trace.retries >= 0 &&
    Number.isInteger(trace.ignoredConfirmSounds) &&
    trace.ignoredConfirmSounds >= 0 &&
    (trace.cascadeP50Ms === undefined || (Number.isFinite(trace.cascadeP50Ms) && trace.cascadeP50Ms > 0)) &&
    (trace.boundaryMisses === undefined || (Number.isInteger(trace.boundaryMisses) && trace.boundaryMisses >= 0)) &&
    (trace.expiredPendingDecisions === undefined ||
      (Number.isInteger(trace.expiredPendingDecisions) && trace.expiredPendingDecisions >= 0)) &&
    (trace.personalEnabled === undefined || typeof trace.personalEnabled === 'boolean') &&
    (trace.personalEnrolled === undefined ||
      (Number.isInteger(trace.personalEnrolled) && trace.personalEnrolled >= 0)) &&
    (trace.micPreset === undefined || micPresets.has(trace.micPreset)) &&
    (trace.lockoutReason === undefined || lockoutReasons.has(trace.lockoutReason))
  );
}

export async function saveTrace(trace: RunTrace): Promise<void> {
  const row = redactTrace(trace);
  if (!accept(row)) return;
  await db.transaction('rw', db.traces, async () => {
    await db.traces.put(omitUndefined(row));
    const stored = await db.traces.orderBy('endedAt').toArray();
    const extra = stored.length - TRACE_CAP;
    if (extra > 0) await db.traces.bulkDelete(stored.slice(0, extra).map((item) => item.id));
  });
  rememberWrite();
}

export async function listTraces(): Promise<RunTrace[]> {
  const rows = await db.traces.orderBy('endedAt').toArray();
  return rows.map(redactTrace);
}

export async function clearTraces(): Promise<void> {
  await db.traces.clear();
  rememberWrite();
}

export async function exportTracesJson(): Promise<string> {
  return JSON.stringify(await listTraces());
}
