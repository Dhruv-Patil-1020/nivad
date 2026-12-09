import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onBrowserSpeech } from '../audio/output/browserTts';
import { sharedPlayer } from '../audio/output/player';
import { acousticEmbedding, topKCosineScore } from '../audio/input/acousticEmbed';
import { computeFloor } from '../audio/input/calibration';
import {
  acceptLongSound,
  burstRejection,
  CASCADE_VERDICTS,
  CascadeLatency,
  decideCascade,
  steadyVoicedTone,
} from '../audio/input/cascadeGate';
import { VocalDetector, type LevelFrame } from '../audio/input/detector';
import { startLevelMeter, visualLevel } from '../audio/input/levelMeter';
import { LevelFramer } from '../audio/input/levelFramer';
import { closeSwitchSession, openSwitchSession, type MicSession } from '../audio/input/micSession';
import { acquireMic, MicStreamError, releaseStream, takePrimedMic } from '../audio/input/micStream';
import { extractPeakCenteredSlice, PcmCapture, SLICE_SAMPLES } from '../audio/input/pcmCapture';
import {
  classifySlice,
  disabledReading,
  ensureYamnet,
  hasUsablePcm,
  unavailableReading,
  type YamnetReading,
} from '../audio/input/yamnetClassifier';
import type { MicErrorReason } from '../domain/flow/events';
import { effectiveThreshold, enrollmentCount, getEnrollment, saveNoiseFloor } from '../storage/enrollment';
import { getSettings } from '../storage/settings';
import type { EnrollmentRecord } from '../domain/types';
import type { MicPort } from './useFlowRunner';

export type MeterReading = { db: number; threshold: number; floor: number };

export type JudgeReading = {
  yamnetStatus: 'idle' | 'loading' | 'ready' | 'unavailable' | 'disabled';
  yamnetTop: { label: string; score: number }[];
  personalScore: number | null;
  personalThreshold: number | null;
  enrolled: number;
  p50: number;
  p95: number;
  verdict: string | null;
};

const idleJudge: JudgeReading = {
  yamnetStatus: 'idle',
  yamnetTop: [],
  personalScore: null,
  personalThreshold: null,
  enrolled: 0,
  p50: 0,
  p95: 0,
  verdict: null,
};

type VocalSwitchOptions = {
  enabled: boolean;
  noiseSuppression: boolean;
  /** Browser tests pass false. A bedside run leaves echo cancellation on. */
  echoCancellation?: boolean;
  /** Drawer recording owns the mic. The switch stays mounted and reacquires on close. */
  suspended?: boolean;
  /** Bumps when the drawer closes so a released mic is opened again. */
  micEpoch?: number;
  /**
   * When false, a burst is forwarded as soon as the level detector hears it.
   * `?testTiming=1` uses that path so the synthetic clips keep their timing.
   */
  cascade?: boolean;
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
  judge: JudgeReading;
  calibrateRoom: () => Promise<void>;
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
  const sessionRef = useRef<MicSession | null>(null);
  const liveCapture = useRef(false);
  const calibrateSink = useRef<((db: number) => void) | null>(null);
  const calibrateTimer = useRef(0);
  const [meter, setMeter] = useState<MeterReading | null>(null);
  const [heard, setHeard] = useState(false);
  const [events, setEvents] = useState<string[]>([]);
  const [judge, setJudge] = useState<JudgeReading>(idleJudge);
  const levelRef = useRef(0);
  const readLevel = useCallback(() => levelRef.current, []);

  const calibrateRoom = useCallback(() => {
    if (!liveCapture.current) return Promise.resolve();
    window.clearTimeout(calibrateTimer.current);
    return new Promise<void>((resolve) => {
      const frames: number[] = [];
      const started = performance.now();
      let settled = false;
      const finish = () => {
        if (settled) return;
        settled = true;
        calibrateSink.current = null;
        window.clearTimeout(calibrateTimer.current);
        void saveNoiseFloor(computeFloor(frames.length ? frames : [-60])).finally(() => resolve());
      };
      calibrateSink.current = (db) => {
        frames.push(db);
        if (performance.now() - started >= 3000) finish();
      };
      calibrateTimer.current = window.setTimeout(finish, 3200);
    });
  }, []);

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
    const session = openSwitchSession();
    sessionRef.current = session;
    liveCapture.current = false;
    const heardTimer = { id: 0 };
    const graph = { stopMeter: () => undefined as void };
    const useCascade = options.cascade !== false;

    const player = sharedPlayer();
    const offPlaying = player.on('playing', () => {
      detectorRef.current?.notifyPlaybackStart(performance.now(), 'clip');
    });
    const offEnded = player.on('ended', () => {
      detectorRef.current?.notifyPlaybackEnd(performance.now(), 'clip');
    });
    const offSpeechStart = onBrowserSpeech('start', () => {
      detectorRef.current?.notifyPlaybackStart(performance.now(), 'speech');
    });
    const offSpeechEnd = onBrowserSpeech('end', () => {
      detectorRef.current?.notifyPlaybackEnd(performance.now(), 'speech');
    });

    const note = (line: string) => {
      setEvents((current) => [line, ...current].slice(0, 6));
    };

    void (async () => {
      try {
        const stored = await getSettings();
        if (session.cancelled) return;
        const enrolled = await getEnrollment();
        if (session.cancelled) return;
        const enrollment: EnrollmentRecord | null = enrolled;
        const yamnetEnabled = stored.yamnetEnabled !== false;
        const personalEnabled = stored.personalCheckEnabled !== false;
        const offset = Number.isFinite(stored.personalThresholdOffset) ? stored.personalThresholdOffset : 0;
        const detector = new VocalDetector({
          noiseFloorDb: stored.calibration?.noiseFloorDb,
          marginDb: stored.calibration?.marginDb,
          longHaThresholdMs: 2000,
        });
        detectorRef.current = detector;
        if (armRef.current) detector.arm();
        const framer = new LevelFramer();
        const latency = new CascadeLatency();
        const box: { capture: PcmCapture | null } = { capture: null };
        const yamnetFaulted = { current: false };

        if (useCascade && yamnetEnabled) {
          setJudge((current) => ({ ...current, yamnetStatus: 'loading', enrolled: enrollmentCount(enrollment) }));
          void ensureYamnet().then((status) => {
            if (session.cancelled) return;
            yamnetFaulted.current = status === 'unavailable';
            setJudge((current) => ({ ...current, yamnetStatus: status, enrolled: enrollmentCount(enrollment) }));
          });
        } else if (useCascade) {
          setJudge((current) => ({ ...current, yamnetStatus: 'disabled', enrolled: enrollmentCount(enrollment) }));
        }

        const onFrame = (frame: LevelFrame) => {
          if (session.cancelled) return;
          const capture = box.capture;
            const found = detector.push(frame);
            levelRef.current = visualLevel(frame.db, detector.floorDb());
            setMeter({ db: frame.db, threshold: detector.thresholdDb(), floor: detector.floorDb() });
            calibrateSink.current?.(frame.db);
            for (const event of found) {
              if (event.type === 'longSound') {
                const noisyRoom = detector.environmentalHold();
                if (noisyRoom) {
                  note('bell-held');
                  continue;
                }
                if (useCascade && yamnetEnabled) {
                  if (yamnetFaulted.current) {
                    note('bell-held');
                    continue;
                  }
                  const raw = capture ? capture.ring() : null;
                  const slice = raw && raw.length > 0 ? extractPeakCenteredSlice(raw, SLICE_SAMPLES) : null;
                  const usable = slice && hasUsablePcm(slice) ? slice : null;
                  let reading: YamnetReading;
                  if (!usable) {
                    reading = unavailableReading('pcm');
                    yamnetFaulted.current = true;
                  } else {
                    reading = classifySlice(usable);
                    if (reading.status === 'unavailable') yamnetFaulted.current = true;
                  }
                  if (
                    !acceptLongSound({
                      yamnetEnabled: true,
                      yamnetStatus: reading.status,
                      topClass: reading.topClass,
                      noisyRoom,
                    })
                  ) {
                    note('bell-held');
                    continue;
                  }
                }
                onLongSoundRef.current?.();
                note('long');
                continue;
              }
              if (event.type === 'sustained') {
                onSustainedRef.current();
                note('sustained');
                continue;
              }
              if (event.type !== 'burst') continue;
              if (!useCascade) {
                setHeard(true);
                window.clearTimeout(heardTimer.id);
                heardTimer.id = window.setTimeout(() => setHeard(false), 400);
                onSoundRef.current();
                note(`burst ${event.peakDb.toFixed(0)}`);
                continue;
              }
              const started = performance.now();
              const raw = capture ? capture.ring() : null;
              const slice = raw && raw.length > 0 ? extractPeakCenteredSlice(raw, SLICE_SAMPLES) : null;
              const usable = slice && hasUsablePcm(slice) ? slice : null;
              let reading: YamnetReading;
              if (!yamnetEnabled) {
                reading = disabledReading();
              } else if (!usable) {
                reading = unavailableReading('pcm');
                yamnetFaulted.current = true;
              } else {
                reading = classifySlice(usable);
                if (reading.status === 'unavailable') yamnetFaulted.current = true;
              }
              const steadyVowel = reading.topClass === 'Music' && usable ? steadyVoicedTone(usable) : false;
              const blocked = reading.status === 'ready' && burstRejection(reading.topClass, steadyVowel, reading.top) !== null;
              const allowPersonal =
                usable !== null && reading.fault !== 'pcm' && reading.fault !== 'empty' && reading.status !== 'loading';
              let personalScore: number | null = null;
              let personalThreshold: number | null = null;
              const takes = enrollment?.takes ?? [];
              const enrolledCount = enrollmentCount(enrollment);
              if (!blocked && allowPersonal && personalEnabled && enrolledCount >= 5 && takes.length >= 5) {
                personalScore = topKCosineScore(acousticEmbedding(usable), takes.map((take) => take.embedding));
                personalThreshold = effectiveThreshold(enrollment, offset);
              }
              const decision = decideCascade({
                yamnetStatus: reading.status,
                topClass: reading.topClass,
                personalEnabled,
                enrolled: enrolledCount,
                score: personalScore,
                threshold: personalThreshold,
                steadyVowel,
                classes: reading.top,
              });
              latency.note(performance.now() - started);
              setJudge({
                yamnetStatus: reading.status,
                yamnetTop: reading.top,
                personalScore,
                personalThreshold,
                enrolled: enrolledCount,
                p50: latency.p50(),
                p95: latency.p95(),
                verdict: decision.verdict,
              });
              note(decision.verdict);
              if (!decision.accepted) continue;
              setHeard(true);
              window.clearTimeout(heardTimer.id);
              heardTimer.id = window.setTimeout(() => setHeard(false), 400);
              onSoundRef.current();
              note(`burst ${event.peakDb.toFixed(0)}`);
            }
        };

        const onSamples = (samples: Float32Array) => {
          for (const frame of framer.push(samples)) onFrame(frame);
        };

        const primed = takePrimedMic();
        const stream = primed
          ? await primed
          : await acquireMic({
              noiseSuppression: stored.noiseSuppression !== false,
              echoCancellation: options.echoCancellation !== false,
            });
        if (session.cancelled) {
          releaseStream(stream);
          return;
        }
        session.stream = stream;
        try {
          const capture = await PcmCapture.start(stream, (_db, samples) => onSamples(samples));
          session.capture = capture;
          if (session.cancelled) {
            await capture.stop();
            releaseStream(stream);
            session.capture = null;
            session.stream = null;
            return;
          }
          box.capture = capture;
          liveCapture.current = true;
        } catch {
          if (session.cancelled) {
            releaseStream(stream);
            session.stream = null;
            return;
          }
          graph.stopMeter = startLevelMeter(stream, onFrame);
          liveCapture.current = true;
        }
      } catch (error) {
        if (session.cancelled) return;
        onErrorRef.current(error instanceof MicStreamError ? error.reason : 'missing');
      }
    })();

    return () => {
      window.clearTimeout(heardTimer.id);
      window.clearTimeout(calibrateTimer.current);
      calibrateSink.current = null;
      graph.stopMeter();
      offPlaying();
      offEnded();
      offSpeechStart();
      offSpeechEnd();
      liveCapture.current = false;
      closeSwitchSession(session);
      if (sessionRef.current === session) sessionRef.current = null;
      detectorRef.current = null;
      const leftover = takePrimedMic();
      if (leftover) void leftover.then((live) => releaseStream(live)).catch(() => undefined);
    };
  }, [options.cascade, options.echoCancellation, options.enabled, options.micEpoch, options.noiseSuppression, options.suspended]);

  return { mic, meter, heard, events, judge, calibrateRoom, readLevel };
}

export { CASCADE_VERDICTS };
