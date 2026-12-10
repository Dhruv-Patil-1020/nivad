import type { ResponseMode } from '../types';

const modes: readonly ResponseMode[] = ['voice-caregiver-confirm', 'touch', 'caregiver', 'partner'];

export type RunOverride = {
  testTiming: boolean;
  clipCapMs?: number;
  listenMs?: number;
  mode?: ResponseMode;
};

/**
 * `?testTiming=1` caps a clip that is still playing at 300 ms and sets listenMs to 2500.
 * The cap does not turn a missing, corrupt, or failed clip into a successful CLIP_ENDED.
 * `&mode=` is applied only together with testTiming. Normal visits ignore both.
 * `cascade`, `audioDebug`, and every other parameter are ignored here.
 * The required YAMNet filter follows saved Settings, not this object.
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
  };
}
