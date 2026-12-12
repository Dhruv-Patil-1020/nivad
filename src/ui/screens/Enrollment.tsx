import { useEffect, useRef, useState } from 'react';
import { acousticEmbedding } from '../../audio/input/acousticEmbed';
import { VocalDetector } from '../../audio/input/detector';
import { LevelFramer } from '../../audio/input/levelFramer';
import { closeSwitchSession, openSwitchSession, type MicSession } from '../../audio/input/micSession';
import { acquireMic, MicStreamError, releaseStream } from '../../audio/input/micStream';
import { extractPeakCenteredSlice, PcmCapture, SLICE_SAMPLES } from '../../audio/input/pcmCapture';
import { displayMappedText, t } from '../../domain/i18n';
import type { UiLang } from '../../domain/types';
import { useSettings, useUiLang } from '../../hooks/useSettings';
import {
  appendEnrollmentTake,
  clearEnrollment,
  deleteLastEnrollmentTake,
  enrollmentCount,
  getEnrollment,
  MAX_ENROLLMENT_TAKES,
  saveNoiseFloor,
} from '../../storage/enrollment';
import { getSettings } from '../../storage/settings';
import { useLiveQuery } from 'dexie-react-hooks';
import { AppShell } from '../components/AppShell';
import { ScreenBackBar } from '../components/ScreenBackBar';
import { BigButton } from '../components/BigButton';
import { MicMeter } from '../components/MicMeter';

type EnrollmentProps = {
  onDone: () => void;
  onTapMode: () => void;
};

type Phase = 'intro' | 'quiet' | 'takes' | 'review';

export function Enrollment({ onDone, onTapMode }: EnrollmentProps) {
  const settings = useSettings();
  const uiLang: UiLang = useUiLang();
  const record = useLiveQuery(() => getEnrollment(), []);
  const count = enrollmentCount(record ?? null);
  const [phase, setPhase] = useState<Phase>('intro');
  const [goal, setGoal] = useState(5);
  const [db, setDb] = useState(-80);
  const [threshold, setThreshold] = useState<number | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(3);
  const [error, setError] = useState<string | null>(null);
  const sessionRef = useRef<MicSession | null>(null);
  const goalRef = useRef(goal);
  const floorReady = useRef(false);
  goalRef.current = goal;
  const listening = phase === 'quiet' || phase === 'takes';

  useEffect(() => () => closeSwitchSession(sessionRef.current), []);

  function startListening(skipQuiet: boolean) {
    closeSwitchSession(sessionRef.current);
    const session = openSwitchSession();
    sessionRef.current = session;
    setError(null);
    setPhase(skipQuiet ? 'takes' : 'quiet');
    setSecondsLeft(3);
    const pending = acquireMic({ noiseSuppression: settings.noiseSuppression !== false });
    void run(session, pending, skipQuiet);
  }

  async function run(session: MicSession, pending: Promise<MediaStream>, skipQuiet: boolean) {
    const quietFrames: number[] = [];
    let finishQuiet = () => undefined as void;
    let quietStarted = 0;
    const box: { capture: PcmCapture | null; detector: VocalDetector | null; quiet: boolean; busy: boolean } = {
      capture: null,
      detector: null,
      quiet: !skipQuiet,
      busy: false,
    };
    try {
      const stream = await pending;
      if (session.cancelled) {
        releaseStream(stream);
        return;
      }
      session.stream = stream;
      const framer = new LevelFramer();
      const capture = await PcmCapture.start(stream, (_level, samples) => {
        const live = box.capture;
        if (!samples || !live || session.cancelled) return;
        for (const frame of framer.push(samples)) {
          setDb(frame.db);
          if (box.quiet) {
            quietFrames.push(frame.db);
            const left = Math.max(0, 3000 - (performance.now() - quietStarted));
            setSecondsLeft(Math.ceil(left / 1000));
            if (performance.now() - quietStarted >= 3000) finishQuiet();
            continue;
          }
          const detector = box.detector;
          if (!detector || box.busy) continue;
          for (const event of detector.push(frame)) {
            if (event.type !== 'burst') continue;
            box.busy = true;
            void captureTake(session, live, event.peakDb, box);
          }
        }
      });
      session.capture = capture;
      if (session.cancelled) {
        await capture.stop();
        releaseStream(stream);
        session.capture = null;
        session.stream = null;
        return;
      }
      quietStarted = performance.now();
      box.capture = capture;
      if (!skipQuiet) {
        await new Promise<void>((resolve) => {
          let settled = false;
          const finish = () => {
            if (settled) return;
            settled = true;
            window.clearTimeout(timer);
            resolve();
          };
          finishQuiet = finish;
          const timer = window.setTimeout(finish, 3200);
        });
        if (session.cancelled) return;
        await saveNoiseFloor(quietFrames);
        if (session.cancelled) return;
        floorReady.current = true;
      }
      const latest = await getSettings();
      if (session.cancelled) return;
      const detector = new VocalDetector({
        noiseFloorDb: latest.calibration?.noiseFloorDb,
        marginDb: latest.calibration?.marginDb,
        longHaThresholdMs: 2000,
      });
      detector.arm();
      box.detector = detector;
      box.quiet = false;
      setThreshold(detector.thresholdDb());
      setPhase('takes');
    } catch (caught) {
      if (session.cancelled) return;
      closeSwitchSession(session);
      if (sessionRef.current === session) sessionRef.current = null;
      setPhase(count >= 5 ? 'review' : 'intro');
      setError(displayMappedText(caught instanceof MicStreamError ? caught.marathi : t('err.mic-busy', uiLang), uiLang));
    }
  }

  async function captureTake(
    session: MicSession,
    capture: PcmCapture,
    peakDb: number,
    box: { busy: boolean },
  ) {
    try {
      const slice = extractPeakCenteredSlice(capture.ring(), SLICE_SAMPLES);
      const saved = await appendEnrollmentTake({
        embedding: Array.from(acousticEmbedding(slice)),
        peakDb,
        at: Date.now(),
      });
      if (session.cancelled) return;
      if (enrollmentCount(saved) >= goalRef.current || enrollmentCount(saved) >= MAX_ENROLLMENT_TAKES) {
        closeSwitchSession(session);
        if (sessionRef.current === session) sessionRef.current = null;
        setPhase('review');
      }
    } finally {
      box.busy = false;
    }
  }

  function tapEscape() {
    closeSwitchSession(sessionRef.current);
    sessionRef.current = null;
    onTapMode();
  }

  const showStart = !listening && count < goal;
  const showAdd = !listening && count >= 5 && count < MAX_ENROLLMENT_TAKES;

  return (
    <AppShell personName={settings.personName} announcement={phase === 'quiet' ? t('cal.quiet', uiLang) : t('enroll.title', uiLang)} uiLang={uiLang}>
      <ScreenBackBar title={t('enroll.title', uiLang)} onBack={onDone} uiLang={uiLang} />
      <div className="enroll-screen support-card mb-6 flex flex-col gap-5">
        <p className="enroll-count" data-enrollment-count={count}>
          {count}/20
        </p>
        {phase === 'quiet' ? <p className="text-title font-[700]">{t('cal.quiet', uiLang)} · {secondsLeft}</p> : null}
        {phase === 'takes' ? <p className="text-body-lg">{t('enroll.say', uiLang)} · {count}/{goal}</p> : null}
        {listening ? <MicMeter db={db} threshold={threshold} uiLang={uiLang} /> : null}
        {showStart ? (
          <BigButton onPress={() => startListening(false)}>{t('enroll.start', uiLang)}</BigButton>
        ) : null}
        {showAdd ? (
          <BigButton
            variant="secondary"
            onPress={() => {
              const next = Math.min(MAX_ENROLLMENT_TAKES, count + 5);
              goalRef.current = next;
              setGoal(next);
              startListening(floorReady.current || Boolean(settings.calibration));
            }}
          >
            {t('enroll.add5', uiLang)}
          </BigButton>
        ) : null}
        {count > 0 && !listening ? (
          <BigButton variant="secondary" onPress={() => void deleteLastEnrollmentTake()}>
            {t('enroll.deleteLast', uiLang)}
          </BigButton>
        ) : null}
        {count >= 5 && !listening ? (
          <BigButton onPress={onDone}>{t('enroll.done', uiLang)}</BigButton>
        ) : null}
        {count > 0 && !listening ? (
          <BigButton
            variant="ghost"
            onPress={() => {
              setGoal(5);
              goalRef.current = 5;
              void clearEnrollment();
            }}
          >
            {t('enroll.clear', uiLang)}
          </BigButton>
        ) : null}
        {error ? (
          <p role="alert" className="text-body text-danger">
            {error}
          </p>
        ) : null}
        <BigButton variant="secondary" onPress={tapEscape}>
          {t('enroll.tap', uiLang)}
        </BigButton>
      </div>
    </AppShell>
  );
}
