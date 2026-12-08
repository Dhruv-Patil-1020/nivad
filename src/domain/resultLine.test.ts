import { describe, expect, it } from 'vitest';
import { mr } from './strings.mr';
import { defaultResultLine, resultLineForRename, settledResultLine } from './resultLine';

describe('result line', () => {
  it('keeps आबांनी हे निवडलं for आबा and follows another name until the sentence is edited', () => {
    expect(defaultResultLine('आबा')).toBe(mr['result.line']);
    expect(defaultResultLine(' आई ')).toBe('आई यांनी हे निवडलं');
    expect(resultLineForRename(mr['result.line'], 'आबा', 'आई')).toBe('आई यांनी हे निवडलं');
    expect(resultLineForRename('आई यांनी हे निवडलं', 'आई', 'मुलगा')).toBe('मुलगा यांनी हे निवडलं');
    expect(resultLineForRename('माझ्या आबांनी हे घेतलं', 'आबा', 'आई')).toBe('माझ्या आबांनी हे घेतलं');
    expect(resultLineForRename(mr['result.line'], 'आबा', 'मुलगा', true)).toBe(mr['result.line']);
    expect(settledResultLine('आई', mr['result.line'], undefined)).toEqual({
      resultLine: 'आई यांनी हे निवडलं',
      resultLineCustomized: false,
    });
    expect(settledResultLine('मुलगा', mr['result.line'], true)).toEqual({
      resultLine: mr['result.line'],
      resultLineCustomized: true,
    });
  });
});
