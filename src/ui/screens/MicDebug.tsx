import { useEffect, useRef, useState } from 'react';
import { computeFloor } from '../../audio/input/calibration';
import { acousticEmbedding, topKCosineScore } from '../../audio/input/acousticEmbed';
import { burstRejection, CascadeLatency, decideCascade, steadyVoicedTone } from '../../audio/input/cascadeGate';
import { startLevelMeter, type LevelFrame } from '../../audio/input/levelMeter';
import { acquireMic, micErrorMessage, releaseStream } from '../../audio/input/micStream';
import { extractPeakCenteredSlice, PcmCapture, SLICE_SAMPLES } from '../../audio/input/pcmCapture';
import { classifySlice, ensureYamnet } from '../../audio/input/yamnetClassifier';
import { displayMappedText, t } from '../../domain/i18n';
import { useSettings, useUiLang } from '../../hooks/useSettings';
import {
  effectiveThreshold,
  enrollmentCount,
  getEnrollment,
  saveNoiseFloor,
} from '../../storage/enrollment';
import type { EnrollmentRecord, UiLang } from '../../domain/types';
import { AppShell } from '../components/AppShell';
import { ScreenBackBar } from '../components/ScreenBackBar';
import { BigButton } from '../components/BigButton';
import { JudgeInspector } from '../components/JudgeInspector';
import { MicMeter } from '../components/MicMeter';

type LevelLog = { t: number; db: number };

export function MicDebug() {
  const settings = useSettings();
  const uiLang: UiLang = useUiLang();
  const calibration = settings.calibration;
  const stopMeter = useRef<(() => void) | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const captureRef = useRef<PcmCapture | null>(null);
  const latencyRef = useRef(new CascadeLatency());
  const enrollmentRef = useRef<EnrollmentRecord | null>(null);
  const calibFrames = useRef<number[] | null>(null);
  const [db, setDb] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [events, setEvents] = useState<string[]>([]);
  const [listening, setListening] = useState(false);
  const [calibrating, setCalibrating] = useState(false);
  const [yamnetStatus, setYamnetStatus] = useState<'idle' | 'ready' | 'unavailable'>('idle');
  const [yamnetTop, setYamnetTop] = useState<{ label: string; score: number }[]>([]);
  const [personalScore, setPersonalScore] = useState<number | null>(null);
  const [personalThreshold, setPersonalThreshold] = useState<number | null>(null);
  const [verdict, setVerdict] = useState<string | null>(null);
  const [p50, setP50] = useState<number | null>(null);
  const [p95, setP95] = useState<number | null>(null);
  const lastScore = useRef(0);

  useEffect(() => {
    const target = window as Window & { __nivadLevels?: LevelLog[] };
    target.__nivadLevels = [];
    return () => {
      stopMeter.current?.();
      const capture = captureRef.current;
      captureRef.current = null;
      void capture?.stop();
      releaseStream(streamRef.current);
    };
  }, []);

  function note(line: string) {
    setEvents((current) => [line, ...current].slice(0, 12));
  }

  function judgeSlice(capture: PcmCapture) {
    const started = performance.now();
    const slice = extractPeakCenteredSlice(capture.ring(), SLICE_SAMPLES);
    const reading = classifySlice(slice);
    const steadyVowel = reading.topClass === 'Music' ? steadyVoicedTone(slice) : false;
    const blocked = reading.status === 'ready' && burstRejection(reading.topClass, steadyVowel, reading.top) !== null;
    const record = enrollmentRef.current;
    const enrolled = enrollmentCount(record);
    let score: number | null = null;
    let threshold: number | null = null;
    if (!blocked && enrolled >= 5 && record?.takes && record.takes.length >= 5) {
      score = topKCosineScore(acousticEmbedding(slice), record.takes.map((take) => take.embedding));
      threshold = effectiveThreshold(record, settings.personalThresholdOffset);
    }
    const decision = decideCascade({
      yamnetStatus: reading.status,
      topClass: reading.topClass,
      personalEnabled: settings.personalCheckEnabled,
      enrolled,
      score,
      threshold,
      steadyVowel,
      classes: reading.top,
    });
    latencyRef.current.note(performance.now() - started);
    setYamnetTop(reading.top);
    setPersonalScore(score);
    setPersonalThreshold(threshold);
    setVerdict(decision.verdict);
    setP50(latencyRef.current.p50());
    setP95(latencyRef.current.p95());
    note(decision.verdict);
  }

  async function start() {
    setError(null);
    stopMeter.current?.();
    const previous = captureRef.current;
    captureRef.current = null;
    void previous?.stop();
    releaseStream(streamRef.current);
    try {
      const stream = await acquireMic({ noiseSuppression: true });
      streamRef.current = stream;
      enrollmentRef.current = await getEnrollment();
      note('stream open');
      setListening(true);
      const origin = performance.now();
      stopMeter.current = startLevelMeter(stream, (frame: LevelFrame) => {
        const target = window as Window & { __nivadLevels?: LevelLog[] };
        target.__nivadLevels = target.__nivadLevels ?? [];
        target.__nivadLevels.push({ t: frame.t - origin, db: frame.db });
        setDb(frame.db);
        if (calibFrames.current) calibFrames.current.push(frame.db);
      });
      void ensureYamnet()
        .then((status) => setYamnetStatus(status))
        .catch(() => setYamnetStatus('unavailable'));
      try {
        const capture = await PcmCapture.start(stream, (level) => {
          if (level < -35) return;
          const now = performance.now();
          if (now - lastScore.current < 400) return;
          lastScore.current = now;
          if (captureRef.current) judgeSlice(captureRef.current);
        });
        captureRef.current = capture;
      } catch {
        note('pcm');
      }
    } catch (caught) {
      const message = displayMappedText(micErrorMessage(caught), uiLang);
      setError(message);
      note(message);
      setListening(false);
    }
  }

  async function calibrate() {
    if (!streamRef.current) await start();
    if (!streamRef.current) return;
    setCalibrating(true);
    const frames: number[] = [];
    calibFrames.current = frames;
    await new Promise<void>((resolve) => {
      window.setTimeout(resolve, 3000);
    });
    calibFrames.current = null;
    const floor = computeFloor(frames.length ? frames : [-60]);
    try {
      await saveNoiseFloor(floor);
      note(`${t('debug.floor', uiLang)} ${floor.toFixed(1)}`);
    } catch {
      setError(t('err.storage', uiLang));
    } finally {
      setCalibrating(false);
    }
  }

  const floor = calibration?.noiseFloorDb ?? null;

  function leave() {
    const url = new URL(window.location.href);
    url.searchParams.delete('micdebug');
    window.location.assign(`${url.pathname}${url.search}${url.hash}`);
  }

  return (
    <AppShell personName={settings.personName} announcement={t('debug.title', uiLang)} uiLang={uiLang}>
      <ScreenBackBar title={t('debug.title', uiLang)} onBack={leave} uiLang={uiLang} />
      <div className="flex flex-col gap-4 pb-6">
        <BigButton onPress={() => void start()}>{t('debug.start', uiLang)}</BigButton>
        <section className="debug-metrics">
          <div className="support-card">
            <p>{t('debug.level', uiLang)}</p>
            <p data-mic-db={db ?? ''} className="text-title font-[700]">{db === null ? '—' : `${db.toFixed(1)} dBFS`}</p>
            <MicMeter db={db ?? -80} threshold={calibration?.thresholdDb ?? null} uiLang={uiLang} />
          </div>
          <div className="support-card">
            <p>{t('debug.floor', uiLang)}</p>
            <p className="text-title font-[700]">{floor === null ? '—' : `${floor.toFixed(1)} dBFS`}</p>
          </div>
        </section>
        <JudgeInspector
          uiLang={uiLang}
          db={db}
          floor={floor}
          threshold={calibration?.thresholdDb ?? null}
          yamnetStatus={yamnetStatus}
          yamnetTop={yamnetTop}
          personalScore={personalScore}
          personalThreshold={personalThreshold}
          p50={p50}
          p95={p95}
          fsm={listening ? 'listening' : 'idle'}
          verdict={verdict}
          events={events}
          onCalibrate={() => void calibrate()}
          calibrating={calibrating}
        />
        {error ? (
          <p role="alert" className="text-body text-danger">
            {error}
          </p>
        ) : null}
      </div>
    </AppShell>
  );
}
