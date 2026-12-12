import { holdSwitch } from './micOwner';
import { releaseStream, trackMicTeardown } from './micStream';
import type { PcmCapture } from './pcmCapture';

export type MicSession = {
  cancelled: boolean;
  stream: MediaStream | null;
  capture: PcmCapture | null;
  inFlight: Promise<void> | null;
  onCancel: (() => void) | null;
  drop: () => void;
  cancel: () => void;
};

/** Claim the switch mic before getUserMedia resolves, and keep a handle that can still release it. */
export function openSwitchSession(): MicSession {
  const session: MicSession = {
    cancelled: false,
    stream: null,
    capture: null,
    inFlight: null,
    onCancel: null,
    drop: () => undefined,
    cancel() {
      if (this.cancelled) return;
      this.cancelled = true;
      const capture = this.capture;
      this.capture = null;
      const stream = this.stream;
      this.stream = null;
      const inFlight = this.inFlight;
      this.inFlight = null;
      const onCancel = this.onCancel;
      this.onCancel = null;
      if (capture) trackMicTeardown(Promise.resolve(capture.stop()));
      if (inFlight) trackMicTeardown(inFlight);
      if (onCancel) {
        try {
          onCancel();
        } catch {
          // Teardown callbacks stay best-effort.
        }
      }
      releaseStream(stream);
    },
  };
  session.drop = holdSwitch(() => session.cancel());
  return session;
}

export function closeSwitchSession(session: MicSession | null): void {
  if (!session) return;
  session.cancel();
  session.drop();
}
