import { describe, expect, it } from 'vitest';
import { mr } from '../../domain/strings.mr';
import { claimExclusive, currentMicOwner, holdSwitch, releaseClaim } from './micOwner';
import { mapMicError, micConstraints } from './micStream';

describe('mic stream errors', () => {
  it('maps permission, device, and capture failures onto Marathi actions', () => {
    expect(mapMicError(new DOMException('no', 'NotAllowedError'))).toMatchObject({
      code: 'NotAllowed',
      reason: 'denied',
      marathi: mr['err.mic-denied'],
      action: mr['touch.switch'],
    });
    expect(mapMicError(new DOMException('no', 'SecurityError')).code).toBe('Security');
    expect(mapMicError(new DOMException('no', 'NotFoundError')).reason).toBe('missing');
    expect(mapMicError(new DOMException('no', 'OverconstrainedError')).code).toBe('Overconstrained');
    expect(mapMicError(new DOMException('no', 'NotReadableError')).reason).toBe('busy');
  });

  it('asks for echo cancellation, no gain control, and the chosen noise suppression', () => {
    expect(micConstraints(true)).toMatchObject({
      echoCancellation: true,
      noiseSuppression: true,
      autoGainControl: false,
      channelCount: 1,
    });
    expect(micConstraints(false).noiseSuppression).toBe(false);
    expect(micConstraints(true, false).echoCancellation).toBe(false);
  });
});

describe('mic owner', () => {
  it('stops the switch before the recorder takes the microphone', () => {
    let released = 0;
    const drop = holdSwitch(() => {
      released += 1;
    });
    expect(currentMicOwner()).toBe('switch');
    claimExclusive('recorder');
    expect(released).toBe(1);
    expect(currentMicOwner()).toBe('recorder');
    releaseClaim('recorder');
    drop();
    expect(currentMicOwner()).toBeNull();
  });
});
