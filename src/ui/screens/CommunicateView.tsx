import { Plus, RotateCw } from 'lucide-react';
import { useRef } from 'react';
import type { PressEvent } from 'react-aria-components';
import type { FlowContext, FlowState } from '../../domain/flow/events';
import {
  announcementFor,
  controlsFor,
  errorSentence,
  levelLabel,
} from '../../domain/flow/selectors';
import { isVoiceMode } from '../../audio/input/micStream';
import { displayMappedText, displayResultLine, optionLabel, t } from '../../domain/i18n';
import type { AnswerBackId, LockoutReason, MicPreset, PhotoSize, UiLang } from '../../domain/types';
import { useUiLang } from '../../hooks/useSettings';
import { BigButton } from '../components/BigButton';
import { ErrorBanner } from '../components/ErrorBanner';
import { MicMeter } from '../components/MicMeter';
import type { ListenGate, MeterReading } from '../../hooks/useVocalSwitch';
import { JudgeInspector, type AudioDebugInfo } from '../components/JudgeInspector';
import { LiveRegion } from '../components/LiveRegion';
import { StopButton } from '../components/StopButton';
import type { VoiceLevelSource } from '../components/VoiceCanvas';
import { resolvePublicPath } from '../publicUrl';
import { BedsideFlow, YamnetLoadingLine } from './BedsideFlow';

export type CommunicateActions = {
  onSelect: (optionId: string) => void;
  onSomethingElse: () => void;
  onPartnerNext?: (optionId: string) => void;
  onPartnerPrev?: (optionId: string) => void;
  onPartnerReplay?: (optionId: string) => void;
  onPartnerRegister?: (optionId: string) => void;
  onYes: () => void;
  onNo: (source?: 'caregiver' | 'switch') => void;
  onUnsure: () => void;
  onRetry?: () => void;
  liveFrames?: boolean;
  playbackTail?: boolean;
  lockoutReason?: LockoutReason | null;
  micPreset?: MicPreset;
  micGate?: ListenGate;
  micDenied?: boolean;
  onBack: () => void;
  onCallBell: () => void;
  onCallBellStop: () => void;
  onAnswerBack: (id: AnswerBackId) => void;
  familyAnswers?: readonly AnswerBackId[];
  answerPlaying?: AnswerBackId | null;
  onUsePartner: () => void;
  onUseCloseMic?: () => void;
  onReplayCategory: () => void;
  onOpenToday: () => void;
  onToggleBadDay: () => void;
  badDayMode: boolean;
  showPhotos: boolean;
  photoSize: PhotoSize;
  onStop: () => void;
  onRestart: () => void;
  onAddItem: () => void;
  onUseTouch: () => void;
};

const CONFIRM_POINTER_GUARD_MS = 350;

/** Ignore pointer and touch on the confirm choices for 350 ms after confirm opens. `?testTiming=1` uses 0. Keyboard still activates them. */
export function confirmPointerGuardMs(testTiming: boolean): number {
  return testTiming ? 0 : CONFIRM_POINTER_GUARD_MS;
}

function isPointerPress(pointerType: PressEvent['pointerType']): boolean {
  return pointerType === 'mouse' || pointerType === 'pen' || pointerType === 'touch';
}

type CommunicateViewProps = CommunicateActions & {
  state: FlowState;
  ctx: FlowContext;
  resultLine: string;
  personName?: string;
  uiLang?: UiLang;
  audioState: 'playing' | 'idle';
  caption: string | null;
  showLayers?: boolean;
  /** YAMNet was requested and could not run. Voice हा stays off; touch stays available. */
  filterUnavailable?: boolean;
  /** Voice mode, the filter is on, and the on-device model is still loading. */
  yamnetLoading?: boolean;
  /** Active configuration requires YAMNet. Idle, loading, and faults stay closed. */
  filterRequired?: boolean;
  /** Effective voice gate: ready, disabled, loading, unavailable, or idle. */
  inputMode?: string;
  meter?: MeterReading | null;
  heard?: boolean;
  debug?: AudioDebugInfo | null;
  confirmPointerGuardMs?: number;
  level?: VoiceLevelSource;
};

const quietLevel: VoiceLevelSource = { readLevel: () => 0 };

type BedsideState = Extract<FlowState, { kind: 'prompt' | 'scan' | 'possible' | 'readback' | 'confirm' | 'result' | 'callBell' }>;

/** Spoken steps share one bedside layout. The remaining states are plain caregiver screens. */
function isBedside(state: FlowState): state is BedsideState {
  return (
    state.kind === 'prompt' ||
    state.kind === 'scan' ||
    state.kind === 'possible' ||
    state.kind === 'readback' ||
    state.kind === 'confirm' ||
    state.kind === 'result' ||
    state.kind === 'callBell'
  );
}

export function CommunicateView({
  state,
  ctx,
  resultLine,
  personName = '',
  uiLang,
  audioState,
  caption,
  showLayers = false,
  filterUnavailable = false,
  yamnetLoading = false,
  filterRequired = false,
  inputMode = 'idle',
  meter = null,
  heard = false,
  debug = null,
  onSelect,
  onSomethingElse,
  onPartnerNext,
  onPartnerPrev,
  onPartnerReplay,
  onPartnerRegister,
  onYes,
  onNo,
  onUnsure,
  onBack,
  onCallBell,
  onCallBellStop,
  onAnswerBack,
  familyAnswers,
  answerPlaying,
  onUsePartner,
  onUseCloseMic,
  onReplayCategory,
  onOpenToday,
  onToggleBadDay,
  badDayMode,
  showPhotos,
  photoSize,
  onStop,
  onRestart,
  onAddItem,
  onUseTouch,
  onRetry,
  liveFrames = false,
  playbackTail = false,
  lockoutReason = null,
  micPreset = 'quiet_room',
  micGate,
  micDenied = false,
  confirmPointerGuardMs: guardMs = CONFIRM_POINTER_GUARD_MS,
  level = quietLevel,
}: CommunicateViewProps) {
  const confirmOpenedAt = useRef<number | null>(null);
  const confirmWasOpen = useRef(false);
  const confirmOpen = state.kind === 'confirm';
  if (confirmOpen && !confirmWasOpen.current) confirmOpenedAt.current = performance.now();
  if (!confirmOpen) confirmOpenedAt.current = null;
  confirmWasOpen.current = confirmOpen;

  function onConfirmPress(action: (event: PressEvent) => void) {
    return (event: PressEvent) => {
      const openedAt = confirmOpenedAt.current;
      if (
        isPointerPress(event.pointerType) &&
        guardMs > 0 &&
        openedAt !== null &&
        performance.now() - openedAt < guardMs
      ) {
        return;
      }
      action(event);
    };
  }

  const activeLang = useUiLang();
  const lang = uiLang ?? activeLang;
  const shownResultLine = displayResultLine(resultLine, personName, lang);
  const shownCaption = displayMappedText(caption, lang);
  const controls = controlsFor(state, ctx);
  const showYamnetLoading = yamnetLoading && isVoiceMode(ctx.responseMode);

  if (isBedside(state)) {
    return (
      <BedsideFlow
        state={state}
        ctx={ctx}
        resultLine={resultLine}
        personName={personName}
        uiLang={lang}
        audioState={audioState}
        caption={caption}
        showLayers={showLayers}
        meter={meter}
        heard={heard}
        debug={debug}
        level={level}
        onSelect={onSelect}
        onSomethingElse={confirmOpen ? onConfirmPress(onSomethingElse) : onSomethingElse}
        onPartnerNext={onPartnerNext}
        onPartnerPrev={onPartnerPrev}
        onPartnerReplay={onPartnerReplay}
        onPartnerRegister={onPartnerRegister}
        onYes={onConfirmPress(() => onYes())}
        onNo={onConfirmPress((event) => onNo(event.pointerType === 'keyboard' ? 'switch' : 'caregiver'))}
        onUnsure={onConfirmPress(() => onUnsure())}
        onBack={onConfirmPress(onBack)}
        onCallBell={onCallBell}
        onCallBellStop={onCallBellStop}
        onAnswerBack={onAnswerBack}
        familyAnswers={familyAnswers}
        answerPlaying={answerPlaying}
        onOpenToday={onOpenToday}
        onToggleBadDay={onToggleBadDay}
        badDayMode={badDayMode}
        showPhotos={showPhotos}
        photoSize={photoSize}
        onStop={onStop}
        onRestart={onRestart}
        onUsePartner={onUsePartner}
        onUseCloseMic={onUseCloseMic}
        onUseTouch={onUseTouch}
        onRetry={onRetry}
        liveFrames={liveFrames}
        playbackTail={playbackTail}
        lockoutReason={lockoutReason}
        micPreset={micPreset}
        micGate={micGate}
        micDenied={micDenied}
        filterUnavailable={filterUnavailable}
        yamnetLoading={showYamnetLoading}
        filterRequired={filterRequired}
        inputMode={inputMode}
      />
    );
  }

  const announcement = announcementFor(state, ctx, shownResultLine, lang);
  // These states render their own visible heading; every other state uses the level label as the page heading.
  const ownHeading = state.kind === 'categoryExhausted' || state.kind === 'somethingElse' || state.kind === 'paused';
  const levelName = levelLabel(state, ctx, lang);

  return (
    <main
      className="run"
      data-flow-state={state.kind}
      data-audio-state={audioState}
      data-voice={controls.indicator ?? 'idle'}
    >
      <LiveRegion text={announcement.text} politeness={announcement.politeness} />
      {showYamnetLoading ? <YamnetLoadingLine uiLang={lang} /> : null}
      {state.kind !== 'categoryExhausted' && filterUnavailable ? (
        <div className="filter-banner" data-filter="unavailable" role="status">
          <p>{t('filter.unavailable', lang)}</p>
          <BigButton variant="sand" size="caregiver-sm" className="run-action" onPress={onUseTouch}>
            {t('touch.switch', lang)}
          </BigButton>
        </div>
      ) : null}
      <header className="bed-top">
        {ownHeading ? <p>{levelName}</p> : <h1>{levelName}</h1>}
        {controls.stop && <StopButton size="caregiver" uiLang={lang} onPress={onStop} />}
      </header>
      {showLayers ? <MicMeter db={meter?.db ?? -80} threshold={meter?.threshold ?? null} uiLang={lang} /> : null}
      {heard ? (
        <p data-layer="heard" className="run-heard">
          {t('heard', lang)}
        </p>
      ) : null}
      {debug ? (
        <aside className="audio-debug" data-audio-debug="true">
          <JudgeInspector
            compact
            uiLang={lang}
            db={meter?.db ?? null}
            floor={debug.floor}
            threshold={meter?.threshold ?? null}
            yamnetStatus={debug.yamnetStatus}
            yamnetTop={debug.yamnetTop}
            personalScore={debug.personalScore}
            personalThreshold={debug.personalThreshold}
            p50={debug.p50}
            p95={debug.p95}
            fsm={debug.fsm}
            verdict={debug.verdict}
            micPreset={debug.micPreset}
            onToggleMicPreset={debug.onToggleMicPreset}
            lockoutReason={debug.lockoutReason}
            events={debug.events}
            onCalibrate={debug.onCalibrate}
            calibrating={debug.calibrating}
            traceLine={debug.traceLine}
            onExportTraces={debug.onExportTraces}
            exportError={debug.exportError}
          />
        </aside>
      ) : null}
      <div className="run-main">
        <div className="run-stage">
          {state.kind === 'categoryExhausted' && (
            <section className="caregiver-panel">
              <h1 className="prompt-title">{t('exhausted.heading', lang)}</h1>
              <ul className="exhausted-items">
                {ctx.categories[state.categoryIndex]?.pages.flat().filter(option => option.kind === 'item').map(option =>
                  <li key={option.id}>{optionLabel(option, lang)}</li>
                )}
              </ul>
              <BigButton onPress={onReplayCategory}>{t('exhausted.replay', lang)}</BigButton>
              <BigButton variant="secondary" onPress={onBack}>{t('exhausted.other', lang)}</BigButton>
              <BigButton variant="sand" onPress={onOpenToday}>{t('exhausted.today', lang)}</BigButton>
            </section>
          )}
          {state.kind === 'somethingElse' ? (
            <div className="caregiver-panel">
              <h1 className="prompt-title">{t('cat.else', lang)}</h1>
              <BigButton icon={Plus} className="w-full" onPress={onAddItem}>
                {t('else.add', lang)}
              </BigButton>
              <BigButton variant="secondary" icon={RotateCw} className="w-full" onPress={onRestart}>
                {t('paused.restart', lang)}
              </BigButton>
            </div>
          ) : null}
          {state.kind === 'paused' ? (
            state.reason === 'silent' ? (
              <div className="pause-rest">
                <h1 className="prompt-title">{t('paused.silent', lang)}</h1>
                <div className="rest-frame">
                  <img src={resolvePublicPath('images/aaba-rest.png')} alt="" width={512} height={512} />
                </div>
                <p className="pause-rest-note">{t('paused.rest', lang)}</p>
              </div>
            ) : (
              <h1 className="prompt-title">{t('paused.ask', lang)}</h1>
            )
          ) : null}
          {state.kind === 'error' ? (
            <ErrorBanner message={errorSentence(state.reason, lang)} nextStep={t('touch.switch', lang)} />
          ) : null}
          {shownCaption ? <p className="run-caption">{shownCaption}</p> : null}
        </div>
        <div className="run-side">
          <div className="run-controls">
            {controls.restart ? (
              <BigButton variant="primary" size="person" icon={RotateCw} className="run-action" onPress={onRestart}>
                {t('paused.restart', lang)}
              </BigButton>
            ) : null}
            {controls.useTouch ? (
              <BigButton variant="secondary" size="person" className="run-action" onPress={onUseTouch}>
                {t('touch.switch', lang)}
              </BigButton>
            ) : null}

          </div>
        </div>
      </div>
    </main>
  );
}
