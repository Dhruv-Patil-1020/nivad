import { describe, expect, it } from 'vitest';
import { heldConfirmViolations, type HeldConfirm } from './heldConfirm';

const clean: HeldConfirm = {
  stayedOnConfirm: true,
  scolding: 0,
  autoConfirmed: false,
  confirmedBefore: 0,
  stopReachable: true,
  confirmedAfter: 1,
};

describe('held confirmation guarantees', () => {
  it('rejects each broken guarantee and accepts the single caregiver confirm', () => {
    expect(heldConfirmViolations({ ...clean, stayedOnConfirm: false })).toContain('confirmation resolved');
    expect(heldConfirmViolations({ ...clean, scolding: 1 })).toContain('scolding banner');
    expect(heldConfirmViolations({ ...clean, autoConfirmed: true })).toContain('voice auto-confirm');
    expect(heldConfirmViolations({ ...clean, confirmedBefore: 1 })).toContain('history before caregiver');
    expect(heldConfirmViolations({ ...clean, stopReachable: false })).toContain('stop unreachable');
    expect(heldConfirmViolations({ ...clean, confirmedAfter: 2 })).toContain('confirmed history count');
    expect(heldConfirmViolations({ ...clean, confirmedAfter: 0 })).toContain('confirmed history count');
    expect(heldConfirmViolations(clean)).toEqual([]);
  });
});
