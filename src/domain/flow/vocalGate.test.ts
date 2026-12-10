import { describe, expect, it } from 'vitest';
import { admitVocal, type VocalGate, type VocalTag } from './vocalGate';

const tag: VocalTag = {
  sessionId: 'run-1',
  micEpoch: 2,
  cycle: 1,
  windowId: 'item:0:0:1:1',
  optionId: 'water',
  eventId: 'burst-1',
  captureStart: 1000,
  captureEnd: 1400,
};

function gate(patch: Partial<VocalGate> = {}): VocalGate {
  return {
    sessionId: 'run-1',
    micEpoch: 2,
    phase: 'pending',
    windowId: 'item:0:0:1:1',
    optionId: 'water',
    consumed: new Set(),
    ...patch,
  };
}

describe('vocal window admission', () => {
  it('accepts an onset that finishes on the originating option inside the pending hold', () => {
    expect(admitVocal(tag, gate({ phase: 'listening' })).ok).toBe(true);
    expect(admitVocal(tag, gate({ phase: 'pending' })).ok).toBe(true);
  });

  it('rejects a result whose window is no longer the one that heard the onset', () => {
    expect(admitVocal(tag, gate({ windowId: 'item:0:0:2:1', optionId: 'tea' }))).toEqual({
      ok: false,
      reason: 'stale-window',
    });
  });

  it('rejects a classification that arrives after the pending cap has moved on', () => {
    expect(admitVocal(tag, gate({ phase: 'listening', windowId: 'item:0:0:2:1', optionId: 'tea' }))).toEqual({
      ok: false,
      reason: 'stale-window',
    });
  });

  it('consumes an event id once', () => {
    expect(admitVocal(tag, gate({ consumed: new Set(['burst-1']) }))).toEqual({ ok: false, reason: 'duplicate' });
  });

  it('rejects a result after STOP', () => {
    expect(admitVocal(tag, gate({ phase: 'stopped' }))).toEqual({ ok: false, reason: 'stopped' });
  });

  it('rejects a result after the microphone epoch changes', () => {
    expect(admitVocal(tag, gate({ micEpoch: 3 }))).toEqual({ ok: false, reason: 'mic-transfer' });
  });

  it('rejects a result during playback or its tail', () => {
    expect(admitVocal(tag, gate({ phase: 'playback' }))).toEqual({ ok: false, reason: 'playback' });
    expect(admitVocal(tag, gate({ phase: 'speaking' }))).toEqual({ ok: false, reason: 'playback' });
  });

  it('rejects a result during confirm so sound cannot confirm', () => {
    expect(admitVocal(tag, gate({ phase: 'confirm' }))).toEqual({ ok: false, reason: 'confirm' });
  });
});
