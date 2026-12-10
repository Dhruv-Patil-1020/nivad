import { describe, expect, it } from 'vitest';
import { yamnetRequired } from './filterAuthority';

const searches = [
  '',
  '?cascade=0',
  '?cascade=1',
  '?testTiming=1',
  '?testTiming=1&mode=voice',
  '?testTiming=1&mode=voice&cascade=0',
  '?testTiming=1&mode=voice&cascade=1',
  '?testTiming=1&mode=touch',
  '?testTiming=1&mode=caregiver',
  '?testTiming=1&mode=voice&audioDebug=1',
  '?testTiming=1&mode=voice&cascade=0&audioDebug=1',
  '?audioDebug=1',
  '?micdebug=1',
  '?lab=1',
  '?testTiming=1&mode=voice&lab=1',
];

describe('required filter authority', () => {
  it('follows the saved YAMNet switch for every production URL', () => {
    for (const search of searches) {
      expect(yamnetRequired(true, search)).toBe(true);
      expect(yamnetRequired(undefined, search)).toBe(true);
      expect(yamnetRequired(false, search)).toBe(false);
    }
  });
});
