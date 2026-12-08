import { describe, expect, it } from 'vitest';
import { traceStats, traceSummaryLine } from './traceStats';
import type { RunTrace } from './types';

function trace(over: Pick<RunTrace, 'outcome' | 'elapsedMs'> & Partial<RunTrace>): RunTrace {
  return {
    id: over.runId ?? over.outcome,
    runId: over.runId ?? over.outcome,
    startedAt: 0,
    endedAt: over.elapsedMs,
    mode: 'touch',
    filterStatus: 'disabled',
    retries: 0,
    ignoredConfirmSounds: 0,
    ...over,
  };
}

describe('traceStats', () => {
  it('keeps timeout and paused runs out of the completed percentiles', () => {
    const stats = traceStats([
      trace({ outcome: 'confirmed', elapsedMs: 100, retries: 2 }),
      trace({ outcome: 'unconfirmed-timeout', elapsedMs: 9000 }),
      trace({ outcome: 'confirmed', elapsedMs: 300 }),
      trace({ outcome: 'paused', elapsedMs: 8000 }),
      trace({ outcome: 'confirmed', elapsedMs: 500, retries: 1 }),
      trace({ outcome: 'stopped', elapsedMs: 50 }),
    ]);
    expect(stats.completedCount).toBe(3);
    expect(stats.completedP50Ms).toBe(300);
    expect(stats.completedP95Ms).toBe(500);
    expect(stats.incompleteCount).toBe(3);
    expect(stats.timeoutCount).toBe(1);
    expect(stats.incompleteElapsedMs).toEqual([9000, 8000, 50]);
    expect(traceSummaryLine(stats)).toContain('पूर्ण 3');
    expect(traceSummaryLine(stats)).toContain('वेळ संपली 1');
    expect(traceSummaryLine(stats)).not.toContain('9000');
  });

  it('does not invent a completion time when nothing was confirmed', () => {
    const stats = traceStats([
      trace({ outcome: 'unconfirmed-timeout', elapsedMs: 4000 }),
      trace({ outcome: 'paused', elapsedMs: 2500 }),
    ]);
    expect(stats.completedCount).toBe(0);
    expect(stats.completedP50Ms).toBeNull();
    expect(stats.completedP95Ms).toBeNull();
    expect(stats.timeoutCount).toBe(1);
    expect(stats.incompleteElapsedMs).toEqual([4000, 2500]);
  });
});
