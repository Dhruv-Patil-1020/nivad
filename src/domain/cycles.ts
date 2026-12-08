/** Stored silent passes before the scan pauses. Missing values stay at the shipped default. */
export function clampCycles(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 2;
  return Math.min(5, Math.max(1, Math.round(value)));
}
