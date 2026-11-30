import { useEffect, useRef, useState } from 'react';
import { VocalDetector } from '../../audio/input/detector';
import { startLevelMeter } from '../../audio/input/levelMeter';
import { holdSwitch } from '../../audio/input/micOwner';
import { acquireMic, MicStreamError, releaseStream } from '../../audio/input/micStream';
import { computeFloor, evaluate, type CalibrationScore, type HaBurst } from '../../audio/input/calibration';
import { mr } from '../../domain/strings.mr';
import type { ResponseMode } from '../../domain/types';
import { updateSettings } from '../../storage/settings';
import { AppShell } from '../components/AppShell';
import { BigButton } from '../components/BigButton';
import { MicMeter } from '../components/MicMeter';

type CalibrationProps = {
  onDone: () => void;
  onSkip: () => void;
};

const modeLabel: Record<Extract<ResponseMode, 'voice' | 'voice-caregiver-confirm' | 'touch'>, string> = {
  voice: mr['mode.voice'],
  'voice-caregiver-confirm': mr['mode.voice-care'],
  touch: mr['mode.touch'],
};

export function Calibration({ onDone, onSkip }: CalibrationProps) {
  const [phase, setPhase] = useState<'idle' | 'quiet' | 'ha' | 'result'>('idle');
  const [db, setDb] = useState(-80);
  const [threshold, setThreshold] = useState<number | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(3);
  const [slots, setSlots] = useState(0);
  const [score, setScore] = useState<CalibrationScore | null>(null);
  const [error, setError] = useState<string | null>(null);
  const floorRef = useRef(-60);
  const stopRef = useRef<(() => void) | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const dropRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    return () => {
      stopRef.current?.();
      dropRef.current?.();
      releaseStream(streamRef.current);
    };
  }, []);

  async function skip() {
    await updateSettings({ responseMode: 'touch' });
    onSkip();
  }

  async function save(next: CalibrationScore) {
    await updateSettings({
      responseMode: next.recommendedMode,
      calibration: {
        noiseFloorDb: floorRef.current,
        haPeakDb: next.haPeakDb,
        haMedianMs: next.haMedianMs,
        marginDb: next.marginDb,
        thresholdDb: next.thresholdDb,
        at: Date.now(),
        device: navigator.userAgent.slice(0, 180),
      },
    });
    onDone();
  }

  async function begin() {
    setError(null);
    setSlots(0);
    setPhase('quiet');
    try {
      const stream = await acquireMic({ noiseSuppression: true });
      streamRef.current = stream;
      dropRef.current = holdSwitch(() => {
        stopRef.current?.();
        releaseStream(streamRef.current);
        streamRef.current = null;
      });
      const frames: number[] = [];
      const started = performance.now();
      await new Promise<void>((resolve) => {
        const stop = startLevelMeter(stream, (frame) => {
          setDb(frame.db);
          frames.push(frame.db);
          const left = Math.max(0, 3000 - (performance.now() - started));
          setSecondsLeft(Math.ceil(left / 1000));
          if (left <= 0) {
            stop();
            resolve();
          }
        });
        stopRef.current = stop;
        window.setTimeout(() => {
          stop();
          resolve();
        }, 3200);
      });
      const floor = computeFloor(frames.length ? frames : [-60]);
      floorRef.current = floor;
      const gate = Math.max(floor + 15, -55);
      setThreshold(gate);
      setPhase('ha');
      const detector = new VocalDetector({ noiseFloorDb: floor });
      detector.arm();
      const bursts: HaBurst[] = [];
      await new Promise<void>((resolve) => {
        let deadline = performance.now() + 6000;
        let settled = false;
        const finish = () => {
          if (settled) return;
          settled = true;
          window.clearInterval(timer);
          stop();
          resolve();
        };
        const stop = startLevelMeter(stream, (frame) => {
          setDb(frame.db);
          for (const event of detector.push(frame)) {
            if (event.type !== 'burst') continue;
            bursts.push({ peakDb: event.peakDb, durationMs: event.end - event.start });
            setSlots(bursts.length);
            deadline = performance.now() + 6000;
            if (bursts.length >= 3) finish();
          }
        });
        const timer = window.setInterval(() => {
          if (performance.now() > deadline) finish();
        }, 200);
        stopRef.current = stop;
      });
      releaseStream(stream);
      streamRef.current = null;
      const next =
        bursts.length >= 3
          ? evaluate(bursts, floor)
          : {
              marginDb: 15,
              thresholdDb: gate,
              separationDb: 0,
              haPeakDb: floor,
              haMedianMs: 0,
              warning: mr['cal.missed'],
              recommendedMode: 'touch' as const,
            };
      setScore(next);
      setPhase('result');
    } catch (caught) {
      setPhase('idle');
      setError(caught instanceof MicStreamError ? caught.marathi : mr['err.mic-busy']);
    }
  }

  return (
    <AppShell personName={mr['person.default']} announcement={mr['cal.quiet']}>
      <div className="flex flex-col gap-5 py-6">
        <h2 className="text-heading font-[700]">{phase === 'ha' ? mr['cal.say-ha'] : mr['cal.quiet']}</h2>
        <MicMeter db={db} threshold={threshold} />
        {phase === 'quiet' ? <p className="text-title font-[700]">{secondsLeft}</p> : null}
        {phase === 'ha' ? (
          <p className="text-body-lg">
            {mr.heard} {slots}/3
          </p>
        ) : null}
        {phase === 'idle' ? <BigButton onPress={() => void begin()}>{mr['cal.start']}</BigButton> : null}
        {phase === 'result' && score ? (
          <div className="flex flex-col gap-3">
            <p className="text-title font-[700]">{score.warning ?? mr['cal.ok']}</p>
            <p className="text-body">{modeLabel[score.recommendedMode]}</p>
            <p className="text-caption text-ink-muted">{Math.round(score.separationDb)} dB</p>
            <BigButton onPress={() => void save(score)}>{mr['editor.save']}</BigButton>
          </div>
        ) : null}
        {error ? (
          <p role="alert" className="text-body text-danger">
            {error}
          </p>
        ) : null}
        <BigButton variant="secondary" onPress={() => void skip()}>
          {mr['cal.skip']}
        </BigButton>
      </div>
    </AppShell>
  );
}
