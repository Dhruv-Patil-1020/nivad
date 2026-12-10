/**
 * Worklet frames are 20 ms (320 samples at 16 kHz).
 * The ScriptProcessor fallback uses a 4096-sample buffer: 256 ms at 16 kHz,
 * about 85 ms at 48 kHz. 500 ms is just under two missed 16 kHz fallback
 * buffers, so one late buffer does not clear the meter, and a halt is
 * caught by a timer that does not need another audio callback.
 */
export const MIC_FRAME_MS = 20;
export const MIC_SCRIPT_BUFFER_SAMPLES = 4096;
export const MIC_STALE_MS = 500;
export const MIC_WATCH_MS = 100;

export function framesFresh(lastFrameAt: number | null, now: number, staleMs = MIC_STALE_MS): boolean {
  return lastFrameAt !== null && now - lastFrameAt <= staleMs;
}

export type YamnetGateStatus = 'idle' | 'loading' | 'ready' | 'unavailable' | 'disabled';

/**
 * One rule for `आता खूण करा` and for admitting a new vocalization.
 * `disabled` is the caregiver switching YAMNet off, so Level-only stays available.
 * This does not decide a candidate that was already captured: pending admission
 * uses the listen window and the 500 ms deadline, not this flag.
 */
export function filterAdmissionAllowed(status: YamnetGateStatus, yamnetRequired: boolean): boolean {
  if (!yamnetRequired || status === 'disabled') return true;
  return status === 'ready';
}

export function microphoneCaptureAllowed(
  tracks: readonly { readyState?: string; muted?: boolean; enabled?: boolean }[] | null | undefined,
): boolean {
  if (!tracks || tracks.length === 0) return false;
  return trackUsable(tracks[0]);
}

export function trackUsable(
  track: { readyState?: string; muted?: boolean; enabled?: boolean } | null | undefined,
): boolean {
  return Boolean(track && track.readyState === 'live' && track.muted !== true && track.enabled !== false);
}

export type ListenReadyInput = {
  micOwned: boolean;
  epochCurrent: boolean;
  trackLive: boolean;
  framesFresh: boolean;
  listeningWindow: boolean;
  filterReady: boolean;
  playbackTailClear: boolean;
  pendingDecision: boolean;
  captureFailed: boolean;
};

/** `आता खूण करा` only when every listening condition holds at once. */
export function vocalListenReady(input: ListenReadyInput): boolean {
  return (
    input.micOwned &&
    input.epochCurrent &&
    input.trackLive &&
    input.framesFresh &&
    input.listeningWindow &&
    input.filterReady &&
    input.playbackTailClear &&
    !input.pendingDecision &&
    !input.captureFailed
  );
}
