import { afterEach, describe, expect, it } from 'vitest';
import { isSessionTouch, resolveResponseMode, setSessionTouch } from './sessionMode';

describe('sessionMode', () => {
  afterEach(() => setSessionTouch(false));

  it('uses the saved mode when nothing was refused', () => {
    expect(resolveResponseMode(undefined, 'voice-caregiver-confirm')).toBe('voice-caregiver-confirm');
    expect(isSessionTouch()).toBe(false);
  });

  it('falls back to touch for the session, and keeps a saved touch or caregiver choice as it is', () => {
    setSessionTouch(true);
    expect(resolveResponseMode(undefined, 'voice-caregiver-confirm')).toBe('touch');
    expect(resolveResponseMode(undefined, 'voice')).toBe('touch');
    expect(resolveResponseMode(undefined, 'caregiver')).toBe('caregiver');
  });

  it('lets the URL override win, and use-voice-again clears the fallback', () => {
    setSessionTouch(true);
    expect(resolveResponseMode('voice', 'voice-caregiver-confirm')).toBe('voice');
    setSessionTouch(false);
    expect(resolveResponseMode(undefined, 'voice-caregiver-confirm')).toBe('voice-caregiver-confirm');
  });
});
