import { beforeEach, describe, expect, it } from 'vitest';
import { db } from './db';
import { TRACE_CAP, clearTraces, exportTracesJson, listTraces, saveTrace } from './traces';
import type { RunTrace } from '../domain/types';

function row(n: number): RunTrace {
  return {
    id: `run-${n}`,
    runId: `run-${n}`,
    startedAt: n,
    endedAt: n,
    elapsedMs: 10 + n,
    outcome: 'confirmed',
    mode: 'touch',
    filterStatus: 'ready',
    retries: 0,
    ignoredConfirmSounds: 0,
  };
}

beforeEach(async () => {
  await db.delete();
  await db.open();
});

describe('trace ring', () => {
  it('keeps the latest 30 and still has them after the database is reopened', async () => {
    for (let n = 1; n <= TRACE_CAP + 1; n += 1) await saveTrace(row(n));
    let stored = await listTraces();
    expect(stored).toHaveLength(TRACE_CAP);
    expect(stored.some((item) => item.runId === 'run-1')).toBe(false);
    expect(stored.at(-1)?.runId).toBe(`run-${TRACE_CAP + 1}`);
    db.close();
    await db.open();
    stored = await listTraces();
    expect(stored).toHaveLength(TRACE_CAP);
    expect(stored.at(-1)?.runId).toBe(`run-${TRACE_CAP + 1}`);
    await clearTraces();
    expect(await listTraces()).toEqual([]);
  });

  it('drops a row that is not redacted diagnostic metadata', async () => {
    await saveTrace({ ...row(1), outcome: 'confirmed', runId: '' });
    await saveTrace({ ...row(2), outcome: 'nope' as RunTrace['outcome'] });
    expect(await listTraces()).toEqual([]);
  });

  it('persists, reloads, and exports a default partner-mode RunTrace with non-zero latency', async () => {
    const partnerTrace: RunTrace = {
      id: 'partner-run-1',
      runId: 'partner-run-1',
      startedAt: 1000,
      endedAt: 2450,
      elapsedMs: 1450,
      outcome: 'confirmed',
      mode: 'partner',
      filterStatus: 'disabled',
      retries: 0,
      ignoredConfirmSounds: 0,
    };
    await saveTrace(partnerTrace);
    db.close();
    await db.open();
    const reloaded = await listTraces();
    expect(reloaded).toEqual([partnerTrace]);
    const exported = JSON.parse(await exportTracesJson()) as RunTrace[];
    expect(exported).toHaveLength(1);
    expect(exported[0]?.mode).toBe('partner');
    expect(exported[0]?.elapsedMs).toBeGreaterThan(0);
    expect(exported[0]).toEqual(partnerTrace);
  });

  it('preserves micPreset and lockoutReason across redactTrace and IndexedDB storage', async () => {
    const locked: RunTrace = {
      ...row(9),
      mode: 'voice-caregiver-confirm',
      outcome: 'stopped',
      micPreset: 'quiet_room',
      lockoutReason: 'ambient_noise_lockout',
    };
    await saveTrace(locked);
    const stored = await listTraces();
    expect(stored).toEqual([locked]);
  });
});
