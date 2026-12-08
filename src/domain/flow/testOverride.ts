import type { ResponseMode } from '../types';

const modes: readonly ResponseMode[] = ['voice-caregiver-confirm', 'touch', 'caregiver'];

export type RunOverride = {
  testTiming: boolean;
  clipCapMs?: number;
  listenMs?: number;
  mode?: ResponseMode;
  /** `?cascade=1` runs the shipped YAMNet gate even when `testTiming=1` shortens clips. */
  cascade?: boolean;
};

/**
 * `?testTiming=1` caps clips at 300 ms and sets listenMs to 2500.
 * `&mode=` is applied only together with testTiming. Normal visits ignore both.
 */
export function readRunOverride(search: string): RunOverride {
  const params = new URLSearchParams(search.replace(/^\?/, ''));
  if (params.get('testTiming') !== '1') return { testTiming: false };
  const requested = params.get('mode');
  const mode = requested === 'voice' ? 'voice-caregiver-confirm' : requested;
  return {
    testTiming: true,
    clipCapMs: 300,
    listenMs: 2500,
    mode: modes.includes(mode as ResponseMode) ? (mode as ResponseMode) : undefined,
    cascade: params.get('cascade') === '1',
  };
}
