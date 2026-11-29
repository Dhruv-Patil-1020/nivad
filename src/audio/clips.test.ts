import { describe, expect, it } from 'vitest';
import { clipUrlFor, setClipManifest } from './clips';

describe('clip manifest', () => {
  it('returns undefined when the key was not generated', () => {
    setClipManifest({});
    expect(clipUrlFor('seed.use.stick')).toBeUndefined();
    expect(clipUrlFor('missing')).toBeUndefined();
  });

  it('maps a seed key to the generated file', () => {
    setClipManifest({
      item_stick: { file: 'item_stick.mp3', text: 'काठी', ms: 400 },
    });
    expect(clipUrlFor('seed.use.stick')).toContain('audio/mr/item_stick.mp3');
    expect(clipUrlFor('item_specs')).toBeUndefined();
  });
});
