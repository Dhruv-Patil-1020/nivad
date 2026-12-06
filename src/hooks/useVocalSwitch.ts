import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { sharedPlayer } from '../audio/output/player';
import { VocalDetector } from '../audio/input/detector';
import { startLevelMeter, visualLevel } from '../audio/input/levelMeter';
import { holdSwitch } from '../audio/input/micOwner';
import { acquireMic, MicStreamError, releaseStream, takePrimedMic } from '../audio/input/micStream';
import type { MicErrorReason } from '../domain/flow/events';
import { getSettings } from '../storage/settings';
import type { MicPort } from './useFlowRunner';

export type MeterReading = { db: number; threshold: number; floor: number };

type VocalSwitchOptions = {
  enabled: boolean;
  noiseSuppression: boolean;
  /** Drawer recording owns the mic. The switch stays mounted and reacquires on close. */
  suspended?: boolean;
  /** Bumps when the drawer closes so a released mic is opened again. */
  micEpoch?: number;
  onSound: () => void;
  onSustained: () => void;
  onLongSound?: () => void;
  onError: (reason: MicErrorReason) => void;
};

export function useVocalSwitch(options: VocalSwitchOptions): {
  mic: MicPort;
  meter: MeterReading | null;
  heard: boolean;
  events: string[];
  readLevel: () => number;
} {
  const onSoundRef = useRef(options.onSound);
  const onSustainedRef = useRef(options.onSustained);
  const onLongSoundRef = useRef(options.onLongSound);
  const onErrorRef = useRef(options.onError);
  onSoundRef.current = options.onSound;
  onSustainedRef.current = options.onSustained;
  onLongSoundRef.current = options.onLongSound;
  onErrorRef.current = options.onError;

  const armRef = useRef(false);
  const detectorRef = useRef<VocalDetector | null>(null);
  const [meter, setMeter] = useState<MeterReading | null>(null);
  const [heard, setHeard] = useState(false);
  const [events, setEvents] = useState<string[]>([]);
  const levelRef = useRef(0);
  const readLevel = useCallback(() => levelRef.current, []);

  const mic = useMemo<MicPort>(
    () => ({
      arm() {
        armRef.current = true;
        detectorRef.current?.arm();
      },
      disarm() {
        armRef.current = false;
        detectorRef.current?.disarm();
      },
    }),
    [],
  );

  useEffect(() => {
    if (!options.enabled || options.suspended) return undefined;
    let cancelled = false;
    let stopMeter = () => undefined as void;
    let stream: MediaStream | null = null;
    let dropHold = () => undefined as void;
    const heardTimer = { id: 0 };

    const player = sharedPlayer();
    const offPlaying = player.on('playing', () => {
      detectorRef.current?.notifyPlaybackStart(performance.now());
    });
    const offEnded = player.on('ended', () => {
      detectorRef.current?.notifyPlaybackEnd(performance.now());
    });

    const note = (line: string) => {
      setEvents((current) => [line, ...current].slice(0, 6));
    };

    void (async () => {
      try {
        const stored = await getSettings();
        if (cancelled) return;
        const detector = new VocalDetector({
          noiseFloorDb: stored.calibration?.noiseFloorDb,
          marginDb: stored.calibration?.marginDb,
          longHaThresholdMs: 2000,
        });
        detectorRef.current = detector;
        if (armRef.current) detector.arm();
        const primed = takePrimedMic();
        stream = primed ? await primed : await acquireMic({ noiseSuppression: stored.noiseSuppression !== false });
        if (cancelled) {
          releaseStream(stream);
          return;
        }
        dropHold = holdSwitch(() => {
          stopMeter();
          releaseStream(stream);
          stream = null;
          detector.disarm();
        });
        stopMeter = startLevelMeter(stream, (frame) => {
          const found = detector.push(frame);
          levelRef.current = visualLevel(frame.db, detector.floorDb());
          setMeter({ db: frame.db, threshold: detector.thresholdDb(), floor: detector.floorDb() });
          for (const event of found) {
            if (event.type === 'burst') {
              setHeard(true);
              window.clearTimeout(heardTimer.id);
              heardTimer.id = window.setTimeout(() => setHeard(false), 400);
              onSoundRef.current();
              note(`burst ${event.peakDb.toFixed(0)}`);
            } else if (event.type === 'sustained') {
              onSustainedRef.current();
              note('sustained');
            } else if (event.type === 'longSound') {
              onLongSoundRef.current?.();
              note('long');
            }
          }
        });
      } catch (error) {
        if (cancelled) return;
        onErrorRef.current(error instanceof MicStreamError ? error.reason : 'missing');
      }
    })();

    return () => {
      cancelled = true;
      window.clearTimeout(heardTimer.id);
      offPlaying();
      offEnded();
      stopMeter();
      releaseStream(stream);
      dropHold();
      detectorRef.current = null;
      const leftover = takePrimedMic();
      if (leftover) void leftover.then((live) => releaseStream(live)).catch(() => undefined);
    };
  }, [options.enabled, options.micEpoch, options.noiseSuppression, options.suspended]);

  return { mic, meter, heard, events, readLevel };
}
