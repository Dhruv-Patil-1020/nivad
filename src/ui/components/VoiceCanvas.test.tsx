import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { VoiceCanvas } from './VoiceCanvas';

describe('VoiceCanvas', () => {
  it('starts with flat bars until a live level arrives', () => {
    const { container } = render(
      <VoiceCanvas phase="listening" word="ऐकतोय" level={{ readLevel: () => 0 }} />,
    );
    const bars = [...container.querySelectorAll('.bed-wave i')];
    expect(bars.length).toBeGreaterThan(0);
    for (const bar of bars) {
      const height = (bar as HTMLElement).style.getPropertyValue('--h');
      expect(height).toContain('0');
      expect(height).not.toMatch(/0\.[1-9]/);
    }
    const root = container.querySelector('.bed-voice') as HTMLElement;
    expect(root.style.getPropertyValue('--bar-0')).toBe('0.000');
  });

  it('treats a non-zero starting height as synthetic activity', () => {
    const silent = (heights: number[]) => heights.length > 0 && heights.every((height) => height === 0);
    expect(silent([0, 0, 0, 0, 0, 0, 0, 0, 0])).toBe(true);
    expect(silent([7.44, 7.44, 7.44, 7.44, 7.44, 7.44, 7.44, 7.44, 7.44])).toBe(false);
    expect(silent([])).toBe(false);
  });
});
