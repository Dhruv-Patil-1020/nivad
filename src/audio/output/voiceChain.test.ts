import { describe, expect, it } from 'vitest';
import { mr } from '../../domain/strings.mr';
import { manifestFrom } from './clipManifest';
import { estimateMs, resolveVoice } from './voiceChain';

describe('voice chain', () => {
  it('uses a family recording before a listed clip', () => {
    const recording = new Blob(['voice'], { type: 'audio/webm' });
    const choice = resolveVoice(
      { recording, seedClipKey: 'stick', labelMr: 'काठी' },
      manifestFrom(['stick']),
    );
    expect(choice).toEqual({ kind: 'blob', blob: recording });
  });

  it('uses a seed clip only when the manifest lists it', () => {
    const listed = resolveVoice({ seedClipKey: 'stick', labelMr: 'काठी' }, manifestFrom(['stick']));
    expect(listed.kind).toBe('url');
    if (listed.kind === 'url') expect(listed.url).toContain('audio/mr/stick.mp3');
    const missing = resolveVoice({ seedClipKey: 'stick', labelMr: 'काठी' }, manifestFrom([]));
    expect(missing).toEqual({
      kind: 'none',
      estimateMs: estimateMs('काठी'),
      caption: mr['err.no-voice'],
    });
  });

  it('estimates 600 ms plus 90 ms per character', () => {
    expect(estimateMs('काठी')).toBe(600 + 90 * Array.from('काठी').length);
    expect(estimateMs('')).toBe(600);
  });
});
