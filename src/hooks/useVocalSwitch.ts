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
import { filterAdmissionAllowed, framesFresh, MIC_STALE_MS, MIC_WATCH_MS, microphoneCaptureAllowed } from '../audio/input/micFreshness';
import { currentMicOwner } from '../audio/input/micOwner';
import {
  acquireMic,
  hasPendingMicTeardown,
  MicStreamError,
  readTrackReport,
  releaseStream,
  takePrimedMic,
  trackMicTeardown,
  waitForMicTeardown,
  type MicTrackReport,
} from '../audio/input/micStream';
import { extractLocalPeakSlice, PcmCapture, SLICE_SAMPLES } from '../audio/input/pcmCapture';
import type { VocalTag } from '../domain/flow/vocalGate';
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
import type { EnrollmentRecord, LockoutReason, MicPreset } from '../domain/types';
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
  personalEnabled: boolean;
};

export type ListenGate = {
  owned: boolean;
  epochCurrent: boolean;
  trackLive: boolean;
  fresh: boolean;
  captureFailed: boolean;
  accepting: boolean;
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
  personalEnabled: false,
};

type VocalSwitchOptions = {
  enabled: boolean;
  noiseSuppression: boolean;
  /** `'quiet_room'` default or `'close_mic'` near-field hall preset. */
  micPreset?: MicPreset;
  /** Returns true while scanning/listening so confirm waits don't trip non-listen lockout. */
  canMonitorLockout?: () => boolean;
  /** Browser tests pass false. A bedside run leaves echo cancellation on. */
  echoCancellation?: boolean;
  /** Drawer recording owns the mic. The switch stays mounted and reacquires on close. */
  suspended?: boolean;
  /** Bumps when the drawer closes so a released mic is opened again. */
  micEpoch?: number;
  /**
   * When false, a burst is forwarded as soon as the level detector hears it.
   * Production always passes true. Level-only is the saved YAMNet switch.
   */
  cascade?: boolean;
  onSound: () => void;
  onSustained: () => void;
  onLongSound?: () => void;
  onError: (reason: MicErrorReason) => void;
  /** Stamped at onset. When set, a burst is delivered here instead of `onSound`. */
  onVocal?: (tag: VocalTag) => void;
  onCandidate?: (open: boolean) => void;
  describeWindow?: () => Omit<VocalTag, 'eventId' | 'captureStart' | 'captureEnd'> | null;
};

export function useVocalSwitch(options: VocalSwitchOptions): {
  mic: MicPort;
  stopNow: () => void;
  meter: MeterReading | null;
  heard: boolean;
  events: string[];
  judge: JudgeReading;
  calibrateRoom: () => Promise<void>;
  readLevel: () => number;
  liveFrames: boolean;
  playbackTail: boolean;
  track: MicTrackReport | null;
  listenGate: ListenGate;
  lockoutReason: LockoutReason | null;
  micPreset: MicPreset;
  clearLockout: () => void;
} {
  const onSoundRef = useRef(options.onSound);
  const onSustainedRef = useRef(options.onSustained);
  const onLongSoundRef = useRef(options.onLongSound);
  const onErrorRef = useRef(options.onError);
  const onVocalRef = useRef(options.onVocal);
  const onCandidateRef = useRef(options.onCandidate);
  const describeRef = useRef(options.describeWindow);
  const canMonitorLockoutRef = useRef(options.canMonitorLockout ?? (() => true));
  onSoundRef.current = options.onSound;
  onSustainedRef.current = options.onSustained;
  onLongSoundRef.current = options.onLongSound;
  onErrorRef.current = options.onError;
  onVocalRef.current = options.onVocal;
  onCandidateRef.current = options.onCandidate;
  describeRef.current = options.describeWindow;
  canMonitorLockoutRef.current = options.canMonitorLockout ?? (() => true);
  const [liveFrames, setLiveFrames] = useState(false);
  const [playbackTail, setPlaybackTail] = useState(false);
  const [track, setTrack] = useState<MicTrackReport | null>(null);
  const [fresh, setFresh] = useState(false);
  const [trackLive, setTrackLive] = useState(false);
  const [captureFailed, setCaptureFailed] = useState(false);
  const [accepting, setAccepting] = useState(false);
  const [sessionEpoch, setSessionEpoch] = useState<number | null>(null);
  const [lockoutReason, setLockoutReason] = useState<LockoutReason | null>(null);
  const [activePreset, setActivePreset] = useState<MicPreset>(options.micPreset ?? 'quiet_room');
  const lockoutRef = useRef<LockoutReason | null>(null);

  const armRef = useRef(false);
  const detectorRef = useRef<VocalDetector | null>(null);
  const sessionRef = useRef<MicSession | null>(null);
  const teardownRef = useRef<(() => void) | null>(null);
  const attachSettledRef = useRef(false);
  const attachWaitersRef = useRef<Array<() => void>>([]);
  const liveCapture = useRef(false);
  const calibrateSink = useRef<((db: number) => void) | null>(null);
  const calibrateTimer = useRef(0);
  const [meter, setMeter] = useState<MeterReading | null>(null);
  const [heard, setHeard] = useState(false);
  const [events, setEvents] = useState<string[]>([]);
  const [judge, setJudge] = useState<JudgeReading>(idleJudge);
  const levelRef = useRef(0);
  const readLevel = useCallback(() => levelRef.current, []);
  const epochRef = useRef(options.micEpoch ?? 0);
  epochRef.current = options.micEpoch ?? 0;
  const freshRef = useRef(false);
  const acceptingRef = useRef(false);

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

  const clearLockout = useCallback(() => {
    lockoutRef.current = null;
    setLockoutReason(null);
    detectorRef.current?.clearLockout();
  }, []);

  const settleAttach = useCallback(() => {
    if (attachSettledRef.current) return;
    attachSettledRef.current = true;
    const waiters = attachWaitersRef.current.splice(0);
    for (const done of waiters) done();
  }, []);

  const stopNow = useCallback(() => {
    armRef.current = false;
    detectorRef.current?.disarm();
    teardownRef.current?.();
    const leftover = takePrimedMic();
    if (leftover) {
      trackMicTeardown(leftover.then((live) => releaseStream(live)).catch(() => undefined));
    }
    if (sessionRef.current) {
      closeSwitchSession(sessionRef.current);
      sessionRef.current = null;
    }
    settleAttach();
  }, [settleAttach]);

  const mic = useMemo<MicPort>(
    () => ({
      arm() {
        armRef.current = true;
        if (!lockoutRef.current) detectorRef.current?.arm();
      },
      disarm() {
        armRef.current = false;
        detectorRef.current?.disarm();
      },
      stopNow,
      awaitAttach() {
        if (attachSettledRef.current) return Promise.resolve();
        return new Promise<void>((resolve) => {
          attachWaitersRef.current.push(resolve);
        });
      },
    }),
    [stopNow],
  );

  useEffect(() => {
    if (!options.enabled || options.suspended) {
      clearLockout();
      return;
    }
    attachSettledRef.current = false;
    const session = openSwitchSession();
    sessionRef.current = session;
    liveCapture.current = false;
    setLiveFrames(false);
    lockoutRef.current = null;
    setLockoutReason(null);
    if (options.micPreset) setActivePreset(options.micPreset);
    const heardTimer = { id: 0 };
    const graph = { stopMeter: () => undefined as void };
    const useCascade = options.cascade !== false;
    const sessionEpoch = options.micEpoch ?? 0;
    setSessionEpoch(sessionEpoch);
    setCaptureFailed(false);
    freshRef.current = false;
    acceptingRef.current = false;
    setFresh(false);
    setAccepting(false);
    setTrackLive(false);
    let lastFrameAt: number | null = null;
    let latched: VocalTag | null = null;
    let publishedStale = false;
    const goStale = () => {
      acceptingRef.current = false;
      detectorRef.current?.disarm();
      latched = null;
      levelRef.current = 0;
      if (publishedStale) return;
      publishedStale = true;
      onCandidateRef.current?.(false);
      freshRef.current = false;
      setAccepting(false);
      setFresh(false);
      setLiveFrames(false);
      setTrackLive(false);
      setMeter((current) => (current ? { ...current, db: current.floor } : current));
    };
    const watch = window.setInterval(() => {
      const owned = currentMicOwner() === 'switch' && epochRef.current === sessionEpoch;
      if (!owned) {
        goStale();
        return;
      }
      if (session.cancelled || !session.stream) return;
      const now = performance.now();
      const tracks = session.stream.getAudioTracks?.() ?? [];
      if (!microphoneCaptureAllowed(tracks) || !framesFresh(lastFrameAt, now, MIC_STALE_MS)) goStale();
    }, MIC_WATCH_MS);

    const player = sharedPlayer();
    let tailTimer = 0;
    const beginTail = () => {
      setPlaybackTail(true);
      window.clearTimeout(tailTimer);
      tailTimer = window.setTimeout(() => setPlaybackTail(false), 400);
    };
    const offPlaying = player.on('playing', () => {
      setPlaybackTail(true);
      detectorRef.current?.notifyPlaybackStart(performance.now(), 'clip');
    });
    const offEnded = player.on('ended', () => {
      detectorRef.current?.notifyPlaybackEnd(performance.now(), 'clip');
      beginTail();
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

    let tornDown = false;
    const teardown = () => {
      if (tornDown) return;
      tornDown = true;
      if (teardownRef.current === teardown) teardownRef.current = null;
      window.clearInterval(watch);
      window.clearTimeout(heardTimer.id);
      window.clearTimeout(tailTimer);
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
      if (leftover) {
        trackMicTeardown(leftover.then((live) => releaseStream(live)).catch(() => undefined));
      }
      settleAttach();
    };
    teardownRef.current = teardown;

    let trackedStartup: Promise<void>;
    const startup = (async () => {
      try {
        const stored = await getSettings();
        if (session.cancelled) return;
        const enrolled = await getEnrollment();
        if (session.cancelled) return;
        const enrollment: EnrollmentRecord | null = enrolled;
        const yamnetEnabled = stored.yamnetEnabled !== false;
        const personalEnabled = stored.personalCheckEnabled === true;
        const offset = Number.isFinite(stored.personalThresholdOffset) ? stored.personalThresholdOffset : 0;
        const preset: MicPreset = options.micPreset ?? stored.micPreset ?? 'quiet_room';
        setActivePreset(preset);
        const detector = new VocalDetector({
          ...(preset === 'quiet_room'
            ? {
                noiseFloorDb: stored.calibration?.noiseFloorDb,
                marginDb: stored.calibration?.marginDb,
                ambientLockout: true,
              }
            : {
                preset: 'close_mic',
                ambientLockout: false,
              }),
          longHaThresholdMs: 2000,
        });
        detectorRef.current = detector;
        if (armRef.current && !lockoutRef.current) detector.arm();
        const framer = new LevelFramer();
        let pushed = 0;
        let wasOpen = false;
        const latency = new CascadeLatency();
        const box: { capture: PcmCapture | null } = { capture: null };
        const yamnetFaulted = { current: false };

        if (useCascade && yamnetEnabled) {
          setJudge((current) => ({
            ...current,
            yamnetStatus: 'loading',
            enrolled: enrollmentCount(enrollment),
            personalEnabled,
          }));
          void ensureYamnet().then((status) => {
            if (session.cancelled) return;
            yamnetFaulted.current = status === 'unavailable';
            setJudge((current) => ({
              ...current,
              yamnetStatus: status,
              enrolled: enrollmentCount(enrollment),
              personalEnabled,
            }));
          });
        } else if (useCascade) {
          setJudge((current) => ({
            ...current,
            yamnetStatus: 'disabled',
            enrolled: enrollmentCount(enrollment),
            personalEnabled,
          }));
        }

        const sliceFor = (startMs: number, endMs: number) => {
          const raw = box.capture?.ring();
          if (!raw || raw.length === 0) return null;
          const local = extractLocalPeakSlice(
            raw,
            pushed - raw.length,
            framer.sampleIndex(startMs),
            framer.sampleIndex(endMs) + 320,
            SLICE_SAMPLES,
          );
          note(`slice ${local.start}-${local.end} peak ${local.peak}`);
          return local.samples;
        };
        const deliver = (captureEnd: number) => {
          if (!acceptingRef.current || lockoutRef.current || epochRef.current !== sessionEpoch) return;
          if (onVocalRef.current) {
            if (!latched) return;
            onVocalRef.current({ ...latched, captureEnd });
          } else onSoundRef.current();
          latched = null;
        };

        const micAuthorized = () =>
          currentMicOwner() === 'switch' &&
          epochRef.current === sessionEpoch &&
          microphoneCaptureAllowed(session.stream?.getAudioTracks?.() ?? []);
        const onFrame = (frame: LevelFrame) => {
          if (session.cancelled || epochRef.current !== sessionEpoch) return;
          // Empty, ended, muted, or stale-session tracks cannot open a new listen.
          // A candidate already inside its pending window is admitted by the runner.
          if (!micAuthorized()) {
            goStale();
            return;
          }
          lastFrameAt = performance.now();
          if (!acceptingRef.current && !lockoutRef.current) {
            acceptingRef.current = true;
            setAccepting(true);
            if (armRef.current) detectorRef.current?.arm();
          }
          if (!freshRef.current) {
            freshRef.current = true;
            publishedStale = false;
            setFresh(true);
            setLiveFrames(true);
            setTrackLive(true);
            setCaptureFailed(false);
          }
          const capture = box.capture;
            detector.setLockoutTracking(canMonitorLockoutRef.current());
            const found = detector.push(frame);
            const open = !lockoutRef.current && detector.candidateOpen();
            if (open && !wasOpen) {
              const described = describeRef.current?.() ?? null;
              if (described) {
                const captureStart = framer.sampleIndex(frame.t);
                latched = {
                  ...described,
                  eventId: `${described.sessionId}:${described.micEpoch}:${described.windowId}:${captureStart}`,
                  captureStart,
                  captureEnd: captureStart,
                };
              }
              onCandidateRef.current?.(true);
            }
            if (!open && wasOpen) onCandidateRef.current?.(false);
            wasOpen = open;
            levelRef.current = visualLevel(frame.db, detector.floorDb());
            setMeter({ db: frame.db, threshold: detector.thresholdDb(), floor: detector.floorDb() });
            calibrateSink.current?.(frame.db);
            for (const event of found) {
              if (event.type === 'lockout') {
                lockoutRef.current = event.reason;
                setLockoutReason(event.reason);
                acceptingRef.current = false;
                setAccepting(false);
                latched = null;
                onCandidateRef.current?.(false);
                note(event.reason);
                continue;
              }
              if (lockoutRef.current || detector.isLockedOut()) continue;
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
                  const slice = sliceFor(event.start, frame.t);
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
                deliver(framer.sampleIndex(event.end) + 320);
                note(`burst ${event.peakDb.toFixed(0)}`);
                continue;
              }
              const started = performance.now();
              const slice = sliceFor(event.start, event.end);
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
                personalEnabled,
              });
              note(decision.verdict);
              if (!decision.accepted) continue;
              const filterStatus = !yamnetEnabled ? 'disabled' : reading.status;
              if (!micAuthorized() || (useCascade && !filterAdmissionAllowed(filterStatus, yamnetEnabled))) {
                latched = null;
                if (!micAuthorized()) goStale();
                note('unauthorized');
                continue;
              }
              setHeard(true);
              window.clearTimeout(heardTimer.id);
              heardTimer.id = window.setTimeout(() => setHeard(false), 400);
              deliver(framer.sampleIndex(event.end) + 320);
              note(`burst ${event.peakDb.toFixed(0)}`);
            }
        };

        const onSamples = (samples: Float32Array) => {
          pushed += samples.length;
          for (const frame of framer.push(samples)) onFrame(frame);
        };

        if (hasPendingMicTeardown()) await waitForMicTeardown();
        if (session.cancelled) return;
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
        const requested = {
          noiseSuppression: stored.noiseSuppression !== false,
          echoCancellation: options.echoCancellation !== false,
          autoGainControl: false,
          channelCount: 1,
        };
        try {
          const capture = await PcmCapture.start(stream, (_db, samples) => onSamples(samples));
          session.capture = capture;
          box.capture = capture;
          try {
            setTrack(readTrackReport(stream, requested, capture.backend));
          } catch {
            setTrack(null);
          }
          if (session.cancelled) {
            await capture.stop();
            releaseStream(stream);
            session.capture = null;
            session.stream = null;
            return;
          }
          box.capture = capture;
          liveCapture.current = true;
          player.ensureRunning?.();
          settleAttach();
        } catch {
          if (session.cancelled) {
            releaseStream(stream);
            session.stream = null;
            return;
          }
          graph.stopMeter = startLevelMeter(stream, onFrame);
          session.onCancel = graph.stopMeter;
          setTrack(readTrackReport(stream, requested, 'meter'));
          liveCapture.current = true;
          player.ensureRunning?.();
          settleAttach();
        }
      } catch (error) {
        if (session.cancelled) return;
        setCaptureFailed(true);
        goStale();
        settleAttach();
        onErrorRef.current(error instanceof MicStreamError ? error.reason : 'missing');
      }
    })();
    trackedStartup = startup.finally(() => {
      if (session.inFlight === trackedStartup) session.inFlight = null;
    });
    session.inFlight = trackedStartup;

    return () => {
      teardown();
    };
  }, [clearLockout, options.cascade, options.echoCancellation, options.enabled, options.micEpoch, options.micPreset, options.noiseSuppression, options.suspended, settleAttach]);

  const listenGate: ListenGate = {
    owned: currentMicOwner() === 'switch',
    epochCurrent: sessionEpoch !== null && sessionEpoch === (options.micEpoch ?? 0),
    trackLive,
    fresh,
    captureFailed,
    accepting: accepting && lockoutReason === null,
  };

  return {
    mic,
    stopNow,
    meter,
    heard,
    events,
    judge,
    calibrateRoom,
    readLevel,
    liveFrames,
    playbackTail,
    track,
    listenGate,
    lockoutReason,
    micPreset: activePreset,
    clearLockout,
  };
}

export { CASCADE_VERDICTS };
