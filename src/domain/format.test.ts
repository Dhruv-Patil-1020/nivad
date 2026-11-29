import { describe, expect, it } from 'vitest';
import { secondsLabel } from './format';

describe('secondsLabel', () => {
  it('keeps half seconds instead of rounding them up', () => {
    expect(secondsLabel(3500)).toBe('3.5');
    expect(secondsLabel(2500)).toBe('2.5');
  });

  it('prints whole seconds without a decimal', () => {
    expect(secondsLabel(2000)).toBe('2');
    expect(secondsLabel(8000)).toBe('8');
  });
});
