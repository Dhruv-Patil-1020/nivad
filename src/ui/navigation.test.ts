import { describe, expect, it } from 'vitest';
import { navigationReducer } from './navigation';

describe('navigationReducer', () => {
  it('moves to the requested view', () => {
    expect(navigationReducer('home', { type: 'go', view: 'inventory' })).toBe('inventory');
    expect(navigationReducer('inventory', { type: 'go', view: 'home' })).toBe('home');
  });
});
