import { describe, expect, it } from 'vitest';
import { mr } from './strings.mr';
import { defaultResultLine, resultLineForRename, settledResultLine } from './resultLine';

describe('result line', () => {
  it('keeps निवड नोंदवली for आबा and follows another name until the sentence is edited', () => {
    expect(defaultResultLine('आबा')).toBe(mr['result.line']);
    expect(defaultResultLine(' आई ')).toBe('आई · निवड नोंदवली');
    expect(resultLineForRename(mr['result.line'], 'आबा', 'आई')).toBe('आई · निवड नोंदवली');
    expect(resultLineForRename('आई · निवड नोंदवली', 'आई', 'मुलगा')).toBe('मुलगा · निवड नोंदवली');
    expect(resultLineForRename('माझ्या आबांनी हे घेतलं', 'आबा', 'आई')).toBe('माझ्या आबांनी हे घेतलं');
    expect(resultLineForRename(mr['result.line'], 'आबा', 'मुलगा', true)).toBe(mr['result.line']);
    expect(settledResultLine('आई', mr['result.line'], undefined)).toEqual({
      resultLine: 'आई · निवड नोंदवली',
      resultLineCustomized: false,
    });
    expect(settledResultLine('मुलगा', mr['result.line'], true)).toEqual({
      resultLine: mr['result.line'],
      resultLineCustomized: true,
    });
  });
});
