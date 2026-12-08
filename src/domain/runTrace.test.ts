import { describe, expect, it } from 'vitest';
import type { FlowState } from './flow/events';
import { buildFlowContext } from './flow/options';
import { initialState, reduce } from './flow/machine';
import { advanceRun, type OpenRun, type RunDiagnostics } from './runTrace';
import { traceStats } from './traceStats';
import type { Item, RunTrace } from './types';

const stick: Item = {
  id: 'stick',
  categoryId: 'needs',
  labelMr: 'काठी',
  defaultOrder: 0,
  archived: false,
  createdAt: 0,
  updatedAt: 0,
};

const diagnostics: RunDiagnostics = {
  mode: 'touch',
  filterStatus: 'disabled',
  cascadeP50Ms: 12,
};

function walk(events: { event: Parameters<typeof reduce>[1]; at: number }[]) {
  const ctx = buildFlowContext({
    items: [stick],
    responseMode: 'touch',
    cycles: 2,
    itemsPerPage: 4,
    listenMs: 2500,
  });
  let state: FlowState = initialState;
  let open: OpenRun | null = null;
  const finished: RunTrace[] = [];
  let n = 0;
  for (const step of events) {
    state = reduce(state, step.event, ctx);
    const next = advanceRun(open, state, step.at, diagnostics, () => `run-${++n}`);
    open = next.open;
    if (next.finished) finished.push(next.finished);
  }
  return { state, open, finished };
}

describe('advanceRun', () => {
  it('counts rejects inside a confirmed run and keeps a timeout as its own incomplete run', () => {
    const confirmed = walk([
      { event: { type: 'START' }, at: 1_000 },
      { event: { type: 'CLIP_ENDED' }, at: 1_100 },
      { event: { type: 'TOUCH_SELECT', optionId: 'needs' }, at: 1_200 },
      { event: { type: 'TOUCH_SELECT', optionId: 'stick' }, at: 1_300 },
      { event: { type: 'CLIP_ENDED' }, at: 1_900 },
      { event: { type: 'CLIP_ENDED' }, at: 2_200 },
      { event: { type: 'SOUND' }, at: 2_300 },
      { event: { type: 'CONFIRM_NO', source: 'caregiver' }, at: 2_400 },
      { event: { type: 'TOUCH_SELECT', optionId: 'stick' }, at: 2_500 },
      { event: { type: 'CLIP_ENDED' }, at: 3_100 },
      { event: { type: 'CLIP_ENDED' }, at: 3_400 },
      { event: { type: 'CONFIRM_YES', source: 'caregiver' }, at: 4_000 },
    ]);
    expect(confirmed.finished).toHaveLength(1);
    expect(confirmed.finished[0]).toMatchObject({
      outcome: 'confirmed',
      retries: 1,
      ignoredConfirmSounds: 1,
      elapsedMs: 3_000,
      cascadeP50Ms: 12,
      filterStatus: 'disabled',
      mode: 'touch',
    });
    expect(confirmed.open).toBeNull();

    const timedOut = walk([
      { event: { type: 'START' }, at: 0 },
      { event: { type: 'CLIP_ENDED' }, at: 100 },
      { event: { type: 'TOUCH_SELECT', optionId: 'needs' }, at: 200 },
      { event: { type: 'TOUCH_SELECT', optionId: 'stick' }, at: 300 },
      { event: { type: 'CLIP_ENDED' }, at: 400 },
      { event: { type: 'CLIP_ENDED' }, at: 500 },
      { event: { type: 'CONFIRM_TIMEOUT' }, at: 9_000 },
      { event: { type: 'TOUCH_SELECT', optionId: 'stick' }, at: 9_100 },
      { event: { type: 'CLIP_ENDED' }, at: 9_200 },
      { event: { type: 'CLIP_ENDED' }, at: 9_300 },
      { event: { type: 'CONFIRM_YES', source: 'caregiver' }, at: 9_500 },
    ]);
    expect(timedOut.finished.map((row) => row.outcome)).toEqual(['unconfirmed-timeout', 'confirmed']);
    expect(timedOut.finished[0]?.elapsedMs).toBe(9_000);
    expect(timedOut.finished[1]?.elapsedMs).toBe(500);
    const stats = traceStats(timedOut.finished);
    expect(stats.completedP50Ms).toBe(500);
    expect(stats.completedP95Ms).toBe(500);
    expect(stats.timeoutCount).toBe(1);
    expect(stats.incompleteElapsedMs).toEqual([9_000]);
  });

  it('closes paused and stopped runs without treating them as confirmed', () => {
    const ctx = buildFlowContext({
      items: [stick],
      responseMode: 'touch',
      cycles: 1,
      itemsPerPage: 4,
      listenMs: 2500,
    });
    const started = reduce(initialState, { type: 'START' }, ctx);
    const opened = advanceRun(null, started, 10, diagnostics, () => 'run-a');
    const paused = advanceRun(opened.open, { kind: 'paused', reason: 'silent' }, 80, diagnostics, () => 'run-b');
    expect(paused.finished?.outcome).toBe('paused');
    expect(paused.finished?.elapsedMs).toBe(70);
    const again = advanceRun(null, started, 10, diagnostics, () => 'run-c');
    const stopped = advanceRun(again.open, { kind: 'stopped' }, 40, diagnostics, () => 'run-d');
    expect(stopped.finished?.outcome).toBe('stopped');
    expect(stopped.open).toBeNull();
    const stats = traceStats([paused.finished!, stopped.finished!]);
    expect(stats.completedCount).toBe(0);
    expect(stats.completedP50Ms).toBeNull();
  });
});
