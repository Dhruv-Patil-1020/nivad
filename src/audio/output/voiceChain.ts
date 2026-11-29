import type { VoicePreference } from '../../domain/types';
import { mr } from '../../domain/strings.mr';
import { estimateMs } from '../../domain/flow/timing';
import { hasMarathiVoice, type ListedVoice } from './browserTts';
import { clipUrlFor } from '../clips';

export type VoiceRequest = {
  recording?: Blob;
  seedClipKey?: string;
  labelMr: string;
};

export type ResolvedVoice =
  | { kind: 'blob'; blob: Blob }
  | { kind: 'url'; url: string }
  | { kind: 'speech'; text: string; estimateMs: number }
  | { kind: 'tone'; estimateMs: number; caption: string };

export type ClipManifest = {
  urlFor(key: string): string | null;
};

export type VoiceOptions = {
  voices?: readonly ListedVoice[];
  preference?: VoicePreference;
};

export { estimateMs };

function listedUrl(key: string, manifest: ClipManifest): string | null {
  const fromManifest = manifest.urlFor(key);
  if (fromManifest) return fromManifest;
  return clipUrlFor(key) ?? null;
}

/**
 * Family recording, then a committed clip, then a Marathi browser voice, then a tone.
 * `piper-first` swaps the first two. Never an English or Hindi voice.
 */
export function resolveVoice(
  request: VoiceRequest,
  manifest: ClipManifest,
  options: VoiceOptions = {},
): ResolvedVoice {
  const preference = options.preference ?? 'family-first';
  const order = preference === 'piper-first' ? (['clip', 'recording'] as const) : (['recording', 'clip'] as const);
  for (const step of order) {
    if (step === 'recording' && request.recording && request.recording.size > 0) {
      return { kind: 'blob', blob: request.recording };
    }
    if (step === 'clip' && request.seedClipKey) {
      const url = listedUrl(request.seedClipKey, manifest);
      if (url) return { kind: 'url', url };
    }
  }
  if (hasMarathiVoice(options.voices ?? [])) {
    return { kind: 'speech', text: request.labelMr, estimateMs: estimateMs(request.labelMr) };
  }
  return {
    kind: 'tone',
    estimateMs: estimateMs(request.labelMr),
    caption: mr['err.no-voice'],
  };
}
