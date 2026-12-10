import type { ClipManifest } from './voiceChain';

/**
 * Default manifest lists no keys. Callers that have loaded
 * public/audio/mr/manifest.json pass those keys to manifestFrom.
 * A missing key is silence plus a caption, not a fetch.
 */
export const availableClipKeys: readonly string[] = [];

function clipUrl(key: string): string {
  const base = import.meta.env.BASE_URL || '/';
  const prefix = base.endsWith('/') ? base : `${base}/`;
  return `${prefix}audio/mr/${encodeURIComponent(key)}.mp3`;
}

export function manifestFrom(keys: readonly string[]): ClipManifest {
  const listed = new Set(keys);
  return {
    urlFor(key: string) {
      return listed.has(key) ? clipUrl(key) : null;
    },
  };
}

export const clipManifest: ClipManifest = manifestFrom(availableClipKeys);
