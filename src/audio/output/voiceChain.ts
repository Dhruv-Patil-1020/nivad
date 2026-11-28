import { mr } from '../../domain/strings.mr';
import { estimateMs } from '../../domain/flow/timing';

export type VoiceRequest = {
  recording?: Blob;
  seedClipKey?: string;
  labelMr: string;
};

export type ResolvedVoice =
  | { kind: 'blob'; blob: Blob }
  | { kind: 'url'; url: string }
  | { kind: 'none'; estimateMs: number; caption: string };

export type ClipManifest = {
  urlFor(key: string): string | null;
};

export { estimateMs };

/**
 * Family recording, then a listed seed clip, then no audio.
 * Browser speech is intentionally absent until Stage 5. Never an English voice.
 */
export function resolveVoice(request: VoiceRequest, manifest: ClipManifest): ResolvedVoice {
  if (request.recording && request.recording.size > 0) {
    return { kind: 'blob', blob: request.recording };
  }
  if (request.seedClipKey) {
    const url = manifest.urlFor(request.seedClipKey);
    if (url) return { kind: 'url', url };
  }
  return {
    kind: 'none',
    estimateMs: estimateMs(request.labelMr),
    caption: mr['err.no-voice'],
  };
}
