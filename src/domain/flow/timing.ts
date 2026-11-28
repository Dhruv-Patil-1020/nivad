/** Visual stand-in when a clip is missing. 600 ms plus 90 ms per character. */
export function estimateMs(text: string): number {
  return 600 + 90 * Array.from(text).length;
}

export function cappedMs(ms: number, cap: number | undefined): number {
  if (cap === undefined) return ms;
  return Math.min(ms, cap);
}
