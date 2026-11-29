/** Seconds for display: whole numbers stay whole, half seconds keep one decimal (3500 → "3.5"). */
export function secondsLabel(ms: number): string {
  const seconds = ms / 1000;
  return Number.isInteger(seconds) ? String(seconds) : seconds.toFixed(1);
}
