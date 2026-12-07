import { holdSwitch } from './micOwner';
import { releaseStream } from './micStream';
import type { PcmCapture } from './pcmCapture';

export type MicSession = {
  cancelled: boolean;
  stream: MediaStream | null;
  capture: PcmCapture | null;
  drop: () => void;
  cancel: () => void;
};

/** Claim the switch mic before getUserMedia resolves, and keep a handle that can still release it. */
export function openSwitchSession(): MicSession {
  const session: MicSession = {
    cancelled: false,
    stream: null,
    capture: null,
    drop: () => undefined,
    cancel() {
      this.cancelled = true;
      const capture = this.capture;
      this.capture = null;
      if (capture) void capture.stop();
      releaseStream(this.stream);
      this.stream = null;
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
