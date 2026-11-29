import { renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { db } from '../storage/db';
import { defaultSettings, updateSettings } from '../storage/settings';
import { useSettingsState } from './useSettings';

describe('useSettingsState', () => {
  beforeEach(async () => {
    await db.delete();
    await db.open();
  });

  it('is not loaded on the first render, then loads the saved mode', async () => {
    await updateSettings({ responseMode: 'touch' });
    const { result } = renderHook(() => useSettingsState());

    expect(result.current.loaded).toBe(false);
    expect(result.current.settings.responseMode).toBe(defaultSettings.responseMode);

    await waitFor(() => expect(result.current.loaded).toBe(true));
    expect(result.current.settings.responseMode).toBe('touch');
  });

  it('counts a missing row as loaded with the defaults', async () => {
    const { result } = renderHook(() => useSettingsState());

    await waitFor(() => expect(result.current.loaded).toBe(true));
    expect(result.current.settings).toEqual(defaultSettings);
  });
});
