import { isVoiceMode } from '../audio/input/micStream';
import type { ResponseMode } from '../domain/types';

const KEY = 'nivad.touchThisSession';

/**
 * A refused or missing microphone drops the run into touch for this browser tab only.
 * Nothing is written to IndexedDB, so the saved response mode is untouched and the next visit starts in voice.
 */
export function isSessionTouch(): boolean {
  try {
    return window.sessionStorage.getItem(KEY) === '1';
  } catch {
    return false;
  }
}

export function setSessionTouch(on: boolean): void {
  try {
    if (on) window.sessionStorage.setItem(KEY, '1');
    else window.sessionStorage.removeItem(KEY);
  } catch {
    // sessionStorage can be blocked. Touch then lasts until the page reloads.
  }
}

/** URL override first, then this session's touch fallback for voice modes, then the saved mode. */
export function resolveResponseMode(override: ResponseMode | undefined, stored: ResponseMode): ResponseMode {
  if (override) return override;
  return isVoiceMode(stored) && isSessionTouch() ? 'touch' : stored;
}
