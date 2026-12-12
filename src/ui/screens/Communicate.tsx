import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useRef, useState } from 'react';
import { isVoiceMode } from '../../audio/input/micStream';
import { traceStats, traceSummaryLine } from '../../domain/traceStats';
import type { FilterStatus, MicPreset, ResponseMode } from '../../domain/types';
import type { RunDiagnostics } from '../../domain/runTrace';
import { t } from '../../domain/i18n';
import { photosShown } from '../../domain/photos';
import { yamnetRequired } from '../../domain/flow/filterAuthority';
import { readRunOverride } from '../../domain/flow/testOverride';
import { currentOption, flowStateName, keyAction } from '../../domain/flow/selectors';
import { listenWindowId, type VocalTag } from '../../domain/flow/vocalGate';
import type { AnswerBackId, CategoryId } from '../../domain/types';
import type { Event, FlowContext, FlowState, MicErrorReason } from '../../domain/flow/events';
import { shouldForwardLongHa, useFlowRunner } from '../../hooks/useFlowRunner';
import { useSettingsState, useUiLang } from '../../hooks/useSettings';
import { useVocalSwitch } from '../../hooks/useVocalSwitch';
import { useWakeLock } from '../../hooks/useWakeLock';
import { answerBackRequest, listAnswerBacks } from '../../storage/answerBacks';
import { exportTracesJson, listTraces } from '../../storage/traces';
import { downloadText } from '../downloadText';
import { resolveResponseMode } from '../../storage/sessionMode';
import { updateSettings } from '../../storage/settings';
import { TodayDrawer } from '../components/TodayDrawer';
import { LiveRegion } from '../components/LiveRegion';
import { StopButton } from '../components/StopButton';
import { CommunicateView, confirmPointerGuardMs } from './CommunicateView';
import './communicate.css';

type CommunicateProps = {
  initialGuessId?: string | null;
  initialCategoryId?: CategoryId | null;
  onHome: () => void;
  onAddItem: (categoryId: CategoryId | null) => void;
};

export function Communicate({ initialGuessId = null, initialCategoryId = null, onHome, onAddItem }: CommunicateProps) {
  const { settings, loaded: settingsLoaded } = useSettingsState();
  const uiLang = useUiLang();
  const [modeNow, setModeNow] = useState<'touch' | 'partner' | null>(null);
  const [presetNow, setPresetNow] = useState<MicPreset | null>(null);
  const [micError, setMicError] = useState<MicErrorReason | null>(null);
  const [todayOpen, setTodayOpen] = useState(false);
  const answerBacks = useLiveQuery(() => listAnswerBacks(), []) ?? [];
  const [answerPlaying, setAnswerPlaying] = useState<AnswerBackId | null>(null);
  const [reloadToken, setReloadToken] = useState(0);
  const [calibrating, setCalibrating] = useState(false);
  const [traceExportError, setTraceExportError] = useState<string | null>(null);
  const [micEpoch, setMicEpoch] = useState(0);
  const flowRef = useRef<{ state: FlowState; ctx: FlowContext | null }>({
    state: { kind: 'idle' },
    ctx: null,
  });
  const search = typeof window === 'undefined' ? '' : window.location.search;
  const override = readRunOverride(search);
  const mode = modeNow ?? resolveResponseMode(override.mode, settings.responseMode);
  const micPreset: MicPreset = presetNow ?? settings.micPreset;
  const filterOn = isVoiceMode(mode) && yamnetRequired(settings.yamnetEnabled, search);
  const showDebug = settings.audioDebug || new URLSearchParams(search).get('audioDebug') === '1';
  const traces = useLiveQuery(() => listTraces(), []) ?? [];
  const diagnosticsRef = useRef<RunDiagnostics>({
    mode: 'voice-caregiver-confirm',
    filterStatus: 'unavailable',
  });
  const dispatchRef = useRef<(event: Event) => void>(() => undefined);
  const candidateRef = useRef(false);
  const micEpochRef = useRef(micEpoch);
  micEpochRef.current = micEpoch;
  const runnerRef = useRef<{
    admitVocal: (tag: VocalTag) => string;
    getSessionId: () => string;
  } | null>(null);
  function closeToday() {
    setTodayOpen(false);
    setMicEpoch((epoch) => epoch + 1);
    setReloadToken((token) => token + 1);
  }

  const yamnetStatusRef = useRef('idle');
  const vocal = useVocalSwitch({
    enabled: settingsLoaded && isVoiceMode(mode),
    suspended: todayOpen,
    micEpoch,
    noiseSuppression: settings.noiseSuppression,
    micPreset,
    canMonitorLockout: () => {
      const kind = flowRef.current.state.kind;
      // While the noise model is still loading, voice cannot confirm. A loud
      // room must not freeze the touch scan the loading line keeps available.
      if (yamnetStatusRef.current === 'loading') return false;
      return kind === 'prompt' || kind === 'scan';
    },
    echoCancellation: !override.testTiming,
    cascade: true,
    onSound: () => dispatchRef.current({ type: 'SOUND' }),
    onCandidate: (open) => {
      candidateRef.current = open;
    },
    describeWindow: () => {
      const live = flowRef.current;
      if (!live.ctx || live.state.kind !== 'scan' || live.state.phase !== 'listening') return null;
      const option = currentOption(live.state, live.ctx);
      if (!option) return null;
      return {
        sessionId: runnerRef.current?.getSessionId() ?? 'pending',
        micEpoch: micEpochRef.current,
        cycle: live.state.cycle,
        windowId: listenWindowId(live.state),
        optionId: option.id,
      };
    },
    onVocal: (tag) => {
      runnerRef.current?.admitVocal(tag);
    },
    onSustained: () => dispatchRef.current({ type: 'SUSTAINED_NOISE' }),
    onLongSound: () => {
      const live = flowRef.current;
      if (!shouldForwardLongHa(live.state, live.ctx, settings.callBellVoiceHoldEnabled)) return;
      dispatchRef.current({ type: 'CALL_BELL', method: 'voice' });
    },
    onError: (reason) => setMicError(reason),
  });
  yamnetStatusRef.current = vocal.judge.yamnetStatus;
  const filterStatus: FilterStatus =
    !isVoiceMode(mode) || settings.yamnetEnabled === false
      ? 'disabled'
      : vocal.judge.yamnetStatus === 'ready'
        ? 'ready'
        : 'unavailable';
  const lockoutReason = vocal.lockoutReason ?? null;
  diagnosticsRef.current = {
    mode: mode as ResponseMode,
    filterStatus,
    micPreset,
    ...(lockoutReason ? { lockoutReason } : {}),
    ...(vocal.judge.p50 > 0 ? { cascadeP50Ms: vocal.judge.p50 } : {}),
    personalEnabled: vocal.judge.personalEnabled,
    personalEnrolled: vocal.judge.enrolled,
    ...(vocal.track
      ? {
          mic: {
            backend: vocal.track.backend,
            noiseSuppression: vocal.track.noiseSuppression,
            echoCancellation: vocal.track.echoCancellation,
            autoGainControl: vocal.track.autoGainControl,
            sampleRate: vocal.track.sampleRate,
            channelCount: vocal.track.channelCount,
            requestedNoiseSuppression: vocal.track.requestedNoiseSuppression,
            requestedEchoCancellation: vocal.track.requestedEchoCancellation,
            requestedAutoGainControl: vocal.track.requestedAutoGainControl,
            requestedChannelCount: vocal.track.requestedChannelCount,
          },
        }
      : {}),
  };
  const runner = useFlowRunner({
    initialGuessId,
    initialCategoryId,
    reloadToken,
    pausedForDrawer: todayOpen,
    pausedForLockout: Boolean(lockoutReason),
    onOpenToday: () => setTodayOpen(true),
    onStopped: onHome,
    mic: vocal.mic,
    diagnosticsRef,
    candidateRef,
    micEpochRef,
  });
  runnerRef.current = runner;
  const bedsideAwake =
    runner.state.kind === 'prompt' ||
    runner.state.kind === 'scan' ||
    runner.state.kind === 'possible' ||
    runner.state.kind === 'readback' ||
    runner.state.kind === 'confirm' ||
    runner.state.kind === 'callBell';
  useWakeLock(bedsideAwake);
  useEffect(() => {
    if (runner.audioState === 'idle' || runner.state.kind !== 'result') setAnswerPlaying(null);
  }, [runner.audioState, runner.state.kind]);

  dispatchRef.current = runner.dispatch;
  flowRef.current = { state: runner.state, ctx: runner.ctx };

  useEffect(() => {
    if (!micError || !runner.ready) return;
    dispatchRef.current({ type: 'MIC_ERROR', reason: micError });
  }, [micError, runner.ready]);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const target = event.target instanceof HTMLElement ? event.target : null;
      if (todayOpen) {
        if (event.key === 'Escape') event.preventDefault();
        return;
      }
      if (event.key === 'Escape') {
        event.preventDefault();
        runner.stop();
        return;
      }
      // The stage button's own press selects once. Handling it here as well skips a level.
      if (target?.closest('[data-stage]')) return;
      const inField = Boolean(target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable));
      const onOtherButton = Boolean(target?.closest('button'));
      const action = keyAction(event.key, runner.state, inField, onOtherButton);
      if (action === 'stop') {
        event.preventDefault();
        runner.stop();
        return;
      }
      if (action === 'select' && runner.ctx) {
        const option = currentOption(runner.state, runner.ctx);
        if (!option) return;
        event.preventDefault();
        runner.select(option.id);
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [runner, todayOpen]);

  if (!runner.ctx) {
    return (
      <div className="run" data-flow-state={flowStateName(runner.state)} data-audio-state={runner.audioState}>
        <LiveRegion text={t('prompt.what', uiLang)} />
        <header className="bed-top"><span>{t('wordmark', uiLang)}</span><StopButton size="caregiver" uiLang={uiLang} onPress={runner.stop} /></header>
      </div>
    );
  }

  const categoryId =
    runner.state.kind === 'somethingElse'
      ? runner.state.categoryId
      : runner.state.kind === 'scan' && runner.state.level === 'item'
        ? (runner.ctx.categories[runner.state.categoryIndex]?.option.categoryId ?? null)
        : null;

  const pictures = photosShown(settings);

  return (
    <>
      <CommunicateView
        state={runner.state}
        ctx={runner.ctx}
        resultLine={settings.resultLine}
        personName={settings.personName}
        uiLang={uiLang}
        audioState={runner.audioState}
        caption={runner.caption}
        showLayers={isVoiceMode(mode)}
        meter={vocal.meter}
        heard={vocal.heard}
        filterUnavailable={filterOn && vocal.judge.yamnetStatus === 'unavailable'}
        yamnetLoading={filterOn && vocal.judge.yamnetStatus === 'loading'}
        filterRequired={filterOn}
        inputMode={vocal.judge.yamnetStatus}
        debug={
          showDebug
            ? {
                floor: vocal.meter?.floor ?? null,
                events: vocal.events,
                fsm: flowStateName(runner.state),
                yamnetStatus: vocal.judge.yamnetStatus,
                yamnetTop: vocal.judge.yamnetTop,
                personalScore: vocal.judge.personalScore,
                personalThreshold: vocal.judge.personalThreshold,
                p50: vocal.judge.p50,
                p95: vocal.judge.p95,
                verdict: vocal.judge.verdict,
                micPreset,
                lockoutReason,
                onToggleMicPreset: () => {
                  const nextPreset: MicPreset = micPreset === 'close_mic' ? 'quiet_room' : 'close_mic';
                  setPresetNow(nextPreset);
                  void updateSettings({ micPreset: nextPreset });
                  vocal.clearLockout?.();
                  setMicEpoch((epoch) => epoch + 1);
                  if (lockoutReason) runner.resumeFromLockout();
                },
                calibrating,
                traceLine: traceSummaryLine(traceStats(traces), uiLang),
                exportError: traceExportError,
                onExportTraces: () => {
                  setTraceExportError(null);
                  void exportTracesJson()
                    .then((json) => downloadText('nivad-traces.json', json))
                    .catch(() => setTraceExportError(t('err.storage', uiLang)));
                },
                onCalibrate: () => {
                  setCalibrating(true);
                  void vocal.calibrateRoom().finally(() => setCalibrating(false));
                },
              }
            : null
        }
        onSelect={runner.select}
        onSomethingElse={runner.somethingElse}
        onPartnerNext={runner.partnerNext}
        onPartnerPrev={runner.partnerPrev}
        onPartnerReplay={runner.partnerReplay}
        onPartnerRegister={runner.partnerRegister}
        onYes={runner.confirmYes}
        onNo={runner.confirmNo}
        onRetry={runner.retryClip}
        liveFrames={vocal.liveFrames}
        playbackTail={vocal.playbackTail}
        lockoutReason={lockoutReason}
        micPreset={micPreset}
        micGate={vocal.listenGate}
        micDenied={micError === 'denied'}
        onUnsure={runner.confirmUnsure}
        onBack={runner.back}
        onCallBell={runner.callBell}
        onCallBellStop={runner.stopCallBell}
        familyAnswers={answerBacks.filter((clip) => Boolean(clip.recording?.size)).map((clip) => clip.id)}
        answerPlaying={answerPlaying}
        onAnswerBack={(id) => {
          const clip = answerBacks.find((row) => row.id === id);
          if (!clip || flowRef.current.state.kind !== 'result') return;
          setAnswerPlaying(id);
          runner.playAside(answerBackRequest(clip));
        }}
        onReplayCategory={() => runner.dispatch({ type: 'REPLAY_CATEGORY' })}
        onOpenToday={() => runner.dispatch({ type: 'OPEN_TODAY_DRAWER' })}
        onUsePartner={() => {
          runner.switchToPartner();
          setModeNow('partner');
          vocal.clearLockout?.();
        }}
        onUseCloseMic={() => {
          setPresetNow('close_mic');
          void updateSettings({ micPreset: 'close_mic' });
          vocal.clearLockout?.();
          setMicEpoch((epoch) => epoch + 1);
          runner.resumeFromLockout();
        }}
        onToggleBadDay={() => {
          void updateSettings({ badDayMode: !settings.badDayMode }).then(() => {
            setReloadToken((token) => token + 1);
          });
        }}
        badDayMode={settings.badDayMode}
        showPhotos={pictures}
        photoSize={settings.photoSize}
        confirmPointerGuardMs={confirmPointerGuardMs(override.testTiming)}
        onStop={runner.stop}
        onRestart={runner.restart}
        onAddItem={() => onAddItem(categoryId)}
        onUseTouch={() => {
          setModeNow('touch');
          runner.switchToTouch();
        }}
        level={{ readLevel: vocal.readLevel }}
      />
      {todayOpen ? <TodayDrawer open onClose={closeToday} /> : null}
    </>
  );
}
