import type { TimeBucket } from './types';

/** Local-time buckets from the blueprint: morning 05:00–10:59, midday 11:00–15:59, evening 16:00–20:59, night 21:00–04:59. */
export function timeBucket(epochMs: number): TimeBucket {
  const hour = new Date(epochMs).getHours();
  if (hour >= 5 && hour < 11) return 'morning';
  if (hour >= 11 && hour < 16) return 'midday';
  if (hour >= 16 && hour < 21) return 'evening';
  return 'night';
}
