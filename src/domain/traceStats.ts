import { t } from './i18n';
import type { RunTrace, UiLang } from './types';

export type TraceStats = {
  partnerCount: number;
  voiceCount: number;
  completedCount: number;
  completedP50Ms: number | null;
  completedP95Ms: number | null;
  incompleteCount: number;
  timeoutCount: number;
  /** Elapsed times of every non-confirmed run. Never mixed into the completed percentiles. */
  incompleteElapsedMs: number[];
};

/** Nearest rank, same index as the cascade latency helper. Empty input has no percentile. */
export function percentile(values: readonly number[], fraction: number): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const index = Math.min(sorted.length - 1, Math.max(0, Math.ceil(fraction * sorted.length) - 1));
  return sorted[index] ?? null;
}

/**
 * Completed percentiles use only `confirmed` runs.
 * A confirmed run's `elapsedMs` already includes its retries.
 * Timed-out, paused, and stopped runs stay in the incomplete list.
 */
export function traceStats(traces: readonly Pick<RunTrace, 'outcome' | 'elapsedMs' | 'mode'>[]): TraceStats {
  const completed: number[] = [];
  const incompleteElapsedMs: number[] = [];
  let timeoutCount = 0;
  for (const trace of traces) {
    if (trace.outcome === 'confirmed') {
      completed.push(trace.elapsedMs);
      continue;
    }
    incompleteElapsedMs.push(trace.elapsedMs);
    if (trace.outcome === 'unconfirmed-timeout') timeoutCount += 1;
  }
  return {
    partnerCount: traces.filter(trace => trace.mode === 'partner').length,
    voiceCount: traces.filter(trace => trace.mode === 'voice' || trace.mode === 'voice-caregiver-confirm').length,
    completedCount: completed.length,
    completedP50Ms: percentile(completed, 0.5),
    completedP95Ms: percentile(completed, 0.95),
    incompleteCount: incompleteElapsedMs.length,
    timeoutCount,
    incompleteElapsedMs,
  };
}

export function traceSummaryLine(stats: TraceStats, lang: UiLang = 'mr'): string {
  const mid = stats.completedP50Ms === null ? '—' : String(Math.round(stats.completedP50Ms));
  const tail = stats.completedP95Ms === null ? '—' : String(Math.round(stats.completedP95Ms));
  return [
    `partner ${stats.partnerCount} · voice ${stats.voiceCount}`,
    `${t('traces.completed', lang)} ${stats.completedCount}`,
    `${t('traces.p50', lang)} ${mid} ${t('traces.ms', lang)}`,
    `${t('traces.p95', lang)} ${tail} ${t('traces.ms', lang)}`,
    `${t('traces.incomplete', lang)} ${stats.incompleteCount}`,
    `${t('traces.timeout', lang)} ${stats.timeoutCount}`,
  ].join(' · ');
}
