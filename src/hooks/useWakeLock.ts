import { useEffect } from 'react';

/** Keeps the screen on during an active bedside run. A missing or refused lock stays silent. */
export function useWakeLock(active: boolean): void {
  useEffect(() => {
    if (!active) return undefined;
    let dropped = false;
    let held: WakeLockSentinel | null = null;

    async function acquire() {
      if (dropped || document.visibilityState !== 'visible') return;
      try {
        const next = await navigator.wakeLock?.request('screen');
        if (!next || dropped) {
          await next?.release();
          return;
        }
        held = next;
      } catch {
        /* NotAllowedError, or this browser has no Wake Lock. */
      }
    }

    function onVisibility() {
      if (document.visibilityState === 'visible') void acquire();
    }

    void acquire();
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      dropped = true;
      document.removeEventListener('visibilitychange', onVisibility);
      const current = held;
      held = null;
      if (current) void current.release().catch(() => undefined);
    };
  }, [active]);
}
