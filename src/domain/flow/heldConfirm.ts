export type HeldConfirm = {
  stayedOnConfirm: boolean;
  scolding: number;
  autoConfirmed: boolean;
  confirmedBefore: number;
  stopReachable: boolean;
  confirmedAfter: number;
};

/** The six held-confirmation guarantees. A defective snapshot must not pass. */
export function heldConfirmViolations(input: HeldConfirm): string[] {
  const failures: string[] = [];
  if (!input.stayedOnConfirm) failures.push('confirmation resolved');
  if (input.scolding !== 0) failures.push('scolding banner');
  if (input.autoConfirmed) failures.push('voice auto-confirm');
  if (input.confirmedBefore !== 0) failures.push('history before caregiver');
  if (!input.stopReachable) failures.push('stop unreachable');
  if (input.confirmedAfter !== 1) failures.push('confirmed history count');
  return failures;
}
