import { render } from '@testing-library/react';
import { expect, it } from 'vitest';
import { defaultSettings } from '../../storage/settings';
import { Illustration, itemArt } from './CategoryArt';

it('uses local radio artwork for the evening decision and रेडिओ item', () => {
  const choice = defaultSettings.dailyDecision?.choices.find(row => row.id === 'decision.radio');
  expect(itemArt(choice!.text)).toBe('radio');
  const { container } = render(<Illustration file={itemArt('रेडिओ')!} />);
  expect(container.querySelector('img')?.src).toMatch(/\/images\/radio\.svg$/);
});
