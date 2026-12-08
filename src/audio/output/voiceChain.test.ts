import { describe, expect, it } from 'vitest';
import { mr } from '../../domain/strings.mr';
import { buildFlowContext } from '../../domain/flow/options';
import { manifestFrom } from './clipManifest';
import { estimateMs, resolveVoice } from './voiceChain';

const en = [{ lang: 'en-US' }];
const hi = [{ lang: 'hi-IN' }];
const mrVoice = [{ lang: 'mr-IN', localService: true }];

describe('voice chain', () => {
  it('uses a family recording before a listed clip', () => {
    const recording = new Blob(['voice'], { type: 'audio/webm' });
    const choice = resolveVoice(
      { recording, seedClipKey: 'stick', labelMr: 'काठी' },
      manifestFrom(['stick']),
      { voices: mrVoice },
    );
    expect(choice).toEqual({ kind: 'blob', blob: recording });
  });

  it('uses a Piper clip before the family recording when piper-first', () => {
    const recording = new Blob(['voice'], { type: 'audio/webm' });
    const choice = resolveVoice(
      { recording, seedClipKey: 'stick', labelMr: 'काठी' },
      manifestFrom(['stick']),
      { preference: 'piper-first', voices: mrVoice },
    );
    expect(choice.kind).toBe('url');
  });

  it('uses a seed clip only when the manifest lists it', () => {
    const listed = resolveVoice({ seedClipKey: 'stick', labelMr: 'काठी' }, manifestFrom(['stick']), { voices: [] });
    expect(listed.kind).toBe('url');
    if (listed.kind === 'url') expect(listed.url).toContain('audio/mr/stick.mp3');
  });

  it('speaks with a Marathi voice and refuses English and Hindi', () => {
    const request = { seedClipKey: 'stick', labelMr: 'काठी' };
    const missing = manifestFrom([]);
    expect(resolveVoice(request, missing, { voices: mrVoice })).toMatchObject({
      kind: 'speech',
      text: 'काठी',
    });
    for (const voices of [en, hi, [], [{ lang: 'mr-IN', localService: false }]]) {
      const choice = resolveVoice(request, missing, { voices });
      expect(choice.kind).toBe('tone');
      if (choice.kind === 'tone') expect(choice.caption).toBe(mr['err.no-voice']);
    }
  });

  it('estimates 600 ms plus 90 ms per character', () => {
    expect(estimateMs('काठी')).toBe(600 + 90 * Array.from('काठी').length);
    expect(estimateMs('')).toBe(600);
  });

  it('replaces the generic prompt with the family recording', () => {
    const recording = new Blob(['prompt'], { type: 'audio/webm' });
    const ctx = buildFlowContext({
      items: [],
      responseMode: 'touch',
      cycles: 1,
      itemsPerPage: 4,
      listenMs: 2500,
      promptRecording: recording,
    });
    expect(ctx.promptClip.recording).toBe(recording);
    expect(ctx.promptClip.seedClipKey).toBeUndefined();
  });
});
