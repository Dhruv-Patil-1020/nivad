import { describe, expect, it } from 'vitest';
import { initialNav, navigationReducer } from './navigation';

describe('navigationReducer', () => {
  it('moves to the requested view', () => {
    expect(navigationReducer(initialNav, { type: 'go', view: 'inventory' })).toEqual({
      view: 'inventory',
      editingId: null,
    });
    expect(
      navigationReducer({ view: 'inventory', editingId: 'seed.use.stick' }, { type: 'go', view: 'home' }),
    ).toEqual({ view: 'home', editingId: null });
  });

  it('opens the editor for a new item or an existing one', () => {
    expect(navigationReducer(initialNav, { type: 'new-item' })).toEqual({
      view: 'editor',
      editingId: null,
    });
    expect(navigationReducer(initialNav, { type: 'edit-item', itemId: 'seed.use.stick' })).toEqual({
      view: 'editor',
      editingId: 'seed.use.stick',
    });
  });
});
