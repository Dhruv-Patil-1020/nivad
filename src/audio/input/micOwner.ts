export type MicOwner = 'switch' | 'recorder' | 'speech';

let owner: MicOwner | null = null;
let releaseSwitch: (() => void) | null = null;

/** The vocal switch registers the function that stops its stream. */
export function holdSwitch(release: () => void): () => void {
  owner = 'switch';
  releaseSwitch = release;
  return () => {
    if (releaseSwitch !== release) return;
    releaseSwitch = null;
    if (owner === 'switch') owner = null;
  };
}

/**
 * Recorder and speech recognition call this before getUserMedia.
 * Android Chrome allows one capture at a time, so the switch lets go first.
 */
export function claimExclusive(next: Exclude<MicOwner, 'switch'>): void {
  if (owner === 'switch') releaseSwitch?.();
  owner = next;
}

export function releaseClaim(who: MicOwner): void {
  if (owner === who) owner = null;
}

export function currentMicOwner(): MicOwner | null {
  return owner;
}
