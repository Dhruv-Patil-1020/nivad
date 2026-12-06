import { describe, expect, it } from 'vitest';
import { pickMarathiVoice } from './browserTts';

describe('Marathi voice choice', () => {
  it('prefers a local mr voice over a remote mr voice', () => {
    const remote = { lang: 'mr-IN', localService: false, name: 'remote' };
    const local = { lang: 'mr-IN', localService: true, name: 'local' };
    expect(pickMarathiVoice([remote, local])?.name).toBe('local');
    expect(pickMarathiVoice([{ lang: 'en-US', localService: true, name: 'english' }, remote])?.name).toBe('remote');
    expect(pickMarathiVoice([{ lang: 'hi-IN', localService: true, name: 'hindi' }])).toBeNull();
  });
});
