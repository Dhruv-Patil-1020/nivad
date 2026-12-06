import { describe, expect, it } from 'vitest';
import { initialNav, initialNavFromLocation, navigationReducer, viewFromLocation } from './navigation';

describe('navigationReducer', () => {
  it('moves to the requested view', () => {
    expect(navigationReducer(initialNav, { type: 'go', view: 'inventory' })).toEqual({
      ...initialNav,
      view: 'inventory',
    });
    expect(
      navigationReducer(
        { ...initialNav, view: 'inventory', editingId: 'seed.use.stick' },
        { type: 'go', view: 'home' },
      ),
    ).toEqual(initialNav);
  });

  it('opens the editor for a new item or an existing one', () => {
    expect(navigationReducer(initialNav, { type: 'new-item' })).toEqual({
      ...initialNav,
      view: 'editor',
    });
    expect(navigationReducer(initialNav, { type: 'new-item', categoryId: 'needs', returnTo: 'communicate' })).toEqual({
      ...initialNav,
      view: 'editor',
      editorCategory: 'needs',
      editorReturn: 'communicate',
    });
    expect(navigationReducer(initialNav, { type: 'edit-item', itemId: 'seed.use.stick' })).toEqual({
      ...initialNav,
      view: 'editor',
      editingId: 'seed.use.stick',
    });
  });

  it('opens communicate inside one category', () => {
    expect(navigationReducer(initialNav, { type: 'start-category', categoryId: 'today' })).toEqual({
      ...initialNav,
      view: 'communicate',
      categoryId: 'today',
    });
  });

  it('opens the lab collector from the hash or the lab query', () => {
    expect(viewFromLocation('#/lab', '')).toBe('lab');
    expect(viewFromLocation('#/lab/', '')).toBe('lab');
    expect(viewFromLocation('', '?lab=1')).toBe('lab');
    expect(viewFromLocation('#/settings', '')).toBeNull();
    expect(viewFromLocation('', '?testTiming=1&mode=voice')).toBeNull();
    expect(initialNavFromLocation('#/lab', '')).toEqual({ ...initialNav, view: 'lab' });
    expect(initialNavFromLocation('', '')).toEqual(initialNav);
  });

  it('opens communicate on a caregiver guess', () => {
    expect(navigationReducer(initialNav, { type: 'guess', itemId: 'seed.use.stick' })).toEqual({
      ...initialNav,
      view: 'communicate',
      guessItemId: 'seed.use.stick',
    });
  });
});
