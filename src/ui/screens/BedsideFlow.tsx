import { ArrowLeft, ArrowRight, Check, Hand, Mic, RotateCcw, Users, Volume2 } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { Button, type PressEvent } from 'react-aria-components';
import type { FlowContext, FlowState, Option } from '../../domain/flow/events';
import { pageOptions } from '../../domain/flow/options';
import {
  announcementFor,
  confirmHint,
  controlsFor,
  currentOption,

  readbackLine,

} from '../../domain/flow/selectors';
import { photosShown } from '../../domain/photos';
import { displayMappedText, displayResultLine, optionLabel, t } from '../../domain/i18n';
import type { AnswerBackId, LockoutReason, MicPreset, PhotoSize, UiLang } from '../../domain/types';
import { answerBackIds } from '../../storage/answerBacks';
import { useBlobUrl } from '../../hooks/useBlobUrl';
import { useUiLang } from '../../hooks/useSettings';
import { filterAdmissionAllowed, vocalListenReady, type YamnetGateStatus } from '../../audio/input/micFreshness';
import type { MeterReading } from '../../hooks/useVocalSwitch';
import { JudgeInspector, type AudioDebugInfo } from '../components/JudgeInspector';
import { BigButton } from '../components/BigButton';
import { ConfirmBar } from '../components/ConfirmBar';
import { LiveRegion } from '../components/LiveRegion';
import { Logo } from '../components/Logo';
import { MicMeter } from '../components/MicMeter';

import { StopButton } from '../components/StopButton';
import { CategoryArt, Illustration, itemArt } from '../components/CategoryArt';
import { FallbackImage } from '../components/FallbackImage';
import type { VoiceLevelSource } from '../components/VoiceCanvas';
import { iconFor } from '../icons';
import { resolvePublicPath } from '../publicUrl';
import './bedside.css';

function voicePresetLabel(preset: MicPreset, lang: UiLang): string {
  const key = preset === 'close_mic' ? 'micPreset.close_mic' : 'micPreset.quiet_room';
  const name = t(key, lang).replace(/\s*\((?:default|डिफॉल्ट)\)\s*$/u, '');
  return `${name} · ${t('mode.offline', lang)}`;
}

export function YamnetLoadingLine({ uiLang }: { uiLang?: UiLang }) {
  const activeLang = useUiLang();
  const lang = uiLang ?? activeLang;
  return (
    <p className="yamnet-loading" role="status" aria-live="polite">
      {t('filter.loading', lang)}
    </p>
  );
}

type BedsideFlowProps = {
  state: FlowState;
  ctx: FlowContext;
  resultLine: string;
  personName?: string;
  uiLang?: UiLang;
  audioState: 'playing' | 'idle';
  caption: string | null;
  showLayers?: boolean;
  meter?: MeterReading | null;
  heard?: boolean;
  debug?: AudioDebugInfo | null;
  level: VoiceLevelSource;
  onSelect: (optionId: string) => void;
  onSomethingElse: (event: PressEvent) => void;
  onPartnerNext?: (optionId: string) => void;
  onPartnerPrev?: (optionId: string) => void;
  onPartnerReplay?: (optionId: string) => void;
  onPartnerRegister?: (optionId: string) => void;
  onYes: (event: PressEvent) => void;
  onNo: (event: PressEvent) => void;
  onUnsure: (event: PressEvent) => void;
  onBack: (event: PressEvent) => void;
  onStop: () => void;
  onRestart: () => void;
  onUsePartner?: () => void;
  onUseCloseMic?: () => void;
  onUseTouch: () => void;
  onRetry?: () => void;
  liveFrames?: boolean;
  playbackTail?: boolean;
  lockoutReason?: LockoutReason | null;
  micPreset?: MicPreset;
  /** Microphone facts from the live capture. Ready text needs every one of them. */
  micGate?: {
    owned: boolean;
    epochCurrent: boolean;
    trackLive: boolean;
    fresh: boolean;
    captureFailed: boolean;
  };
  micDenied?: boolean;
  filterUnavailable?: boolean;
  yamnetLoading?: boolean;
  /** YAMNet is part of the active configuration, so idle, loading, and faults stay closed. */
  filterRequired?: boolean;
  inputMode?: string;
  showPhotos?: boolean;
  photoSize?: PhotoSize;
  badDayMode?: boolean;
  onToggleBadDay?: () => void;
  onOpenToday?: () => void;
  onCallBell?: () => void;
  onCallBellStop?: () => void;
  onAnswerBack?: (id: AnswerBackId) => void;
  familyAnswers?: readonly AnswerBackId[];
  answerPlaying?: AnswerBackId | null;
};

function OptionVisual({
  option,
  alt,
  iconSize,
  showPhotos,
  photoSize,
}: {
  option: Option;
  alt: string;
  iconSize: number;
  showPhotos: boolean;
  photoSize: PhotoSize;
}) {
  const blob = option.photo?.kind === 'blob' ? option.photo.blob : undefined;
  const blobUrl = useBlobUrl(blob);
  const src = blobUrl ?? (option.photo?.kind === 'url' ? resolvePublicPath(option.photo.url) : undefined);
  const Icon = iconFor(option.icon);
  const icon = (
    <Icon aria-hidden="true" absoluteStrokeWidth size={iconSize} strokeWidth={iconSize > 48 ? 1.75 : 2} className="text-ink" />
  );
  if (option.kind === 'category' && option.categoryId) {
    return <CategoryArt id={option.categoryId} />;
  }
  const art = option.id.startsWith('seed.') || option.categoryId === 'decision' || !src ? itemArt(option.labelMr) : undefined;
  if (art && !(showPhotos && blobUrl)) return <Illustration file={art} />;
  if (showPhotos && src) {
    return (
      <FallbackImage
        src={src}
        alt={alt}
        className={`content-photo bed-photo photo-${photoSize}`}
        data-photo-size={photoSize}
        fallback={icon}
      />
    );
  }
  return icon;
}

export function BedsideFlow({
  state,
  ctx,
  resultLine,
  personName = '',
  uiLang,
  audioState,
  caption,
  showLayers = false,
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
  onStop,
  onRestart,
  onUsePartner,
  onUseCloseMic,
  onUseTouch,
  onRetry,
  liveFrames = false,
  playbackTail = false,
  lockoutReason = null,
  micPreset = 'quiet_room',
  micGate,
  micDenied = false,
  filterUnavailable = false,
  yamnetLoading = false,
  filterRequired = false,
  inputMode = 'idle',
  showPhotos = false,
  photoSize = 'off',
  badDayMode = false,
  onCallBell,
  onCallBellStop,
  onAnswerBack,
  familyAnswers = [],
  answerPlaying,
}: BedsideFlowProps) {
  const activeLang = useUiLang();
  const lang = uiLang ?? activeLang;
  const pictures = photosShown({ photosEnabled: showPhotos, photoSize: showPhotos ? photoSize : 'off' });
  const size: PhotoSize = pictures ? photoSize : 'off';
  const holdTimer = useRef<number | null>(null);
  const holdFired = useRef(false);
  const questionRef = useRef<HTMLParagraphElement>(null);
  const option = currentOption(state, ctx);
  useEffect(() => {
    return () => {
      if (holdTimer.current !== null) window.clearTimeout(holdTimer.current);
    };
  }, [option?.id, state.kind]);
  useEffect(() => {
    if (state.kind !== 'confirm') return;
    questionRef.current?.focus();
  }, [state.kind, option?.id]);
  const noiseNotice = 'noiseNotice' in state && state.noiseNotice;
  const controls = controlsFor(state, ctx);
  const voiceMode = ctx.responseMode === 'voice' || ctx.responseMode === 'voice-caregiver-confirm';
  const partnerMode = ctx.responseMode === 'partner';
  const ambientLockout = voiceMode && lockoutReason === 'ambient_noise_lockout';

  const activity = Boolean(meter && meter.db > meter.floor + 8 && !heard);
  const listening = state.kind === 'scan' && state.phase === 'listening';
  const gateStatus: YamnetGateStatus =
    inputMode === 'loading' || inputMode === 'ready' || inputMode === 'unavailable' || inputMode === 'disabled'
      ? inputMode
      : 'idle';
  const filterReady = filterRequired
    ? filterAdmissionAllowed(gateStatus, true)
    : !filterUnavailable && !yamnetLoading;
  const pendingDecision = state.kind === 'scan' && state.pendingDecision === true;
  const audioFailed = 'audioFailed' in state && state.audioFailed;
  const readyToMark =
    !ambientLockout &&
    (micGate
      ? vocalListenReady({
          micOwned: micGate.owned,
          epochCurrent: micGate.epochCurrent,
          trackLive: micGate.trackLive,
          framesFresh: micGate.fresh,
          listeningWindow: listening,
          filterReady,
          playbackTailClear: !playbackTail,
          pendingDecision,
          captureFailed: micGate.captureFailed,
        })
      : liveFrames && listening && filterReady && !playbackTail && !pendingDecision);
  const micStale = Boolean(
    micGate &&
      !pendingDecision &&
      (micGate.captureFailed || !micGate.fresh || !micGate.trackLive || !micGate.owned),
  );
  const showMicAssist = voiceMode && listening && micStale && !audioFailed && !ambientLockout;
  const direct = Boolean(
    ctx.responseMode === 'touch' &&
    !badDayMode &&
    !ctx.badDayMode &&
    state.kind === 'scan' &&
    (ctx.directTouch || state.level === 'item'),
  );
  const ModeIcon = partnerMode ? Users : voiceMode ? Mic : Hand;
  const modeLabel = partnerMode
    ? t('mode.partner', lang)
    : voiceMode
      ? voicePresetLabel(micPreset, lang)
      : ctx.responseMode === 'caregiver'
        ? t('mode.caregiver', lang)
        : t('mode.touch', lang);
  function status() {
    if (audioFailed) return lang === 'en' ? 'Audio unavailable' : 'आवाज उपलब्ध नाही';
    if (state.kind === 'confirm') return confirmHint(state.heardHa, ctx.responseMode, lang);
    if (state.kind === 'possible') return state.source === 'voice' ? t('mic.candidate', lang) : lang === 'en' ? 'Checking choice' : 'निवड तपासूया';
    if (audioState === 'playing') return t('voice.speaking', lang);
    if (state.kind === 'result') return '';
    if (state.kind === 'readback') return lang === 'en' ? 'Confirming choice' : 'पुन्हा वाचून पहा';
    if (!listening) return lang === 'en' ? 'Showing option' : 'पर्याय दाखवतोय';
    if (partnerMode) return t('partner.waiting', lang);
    if (!voiceMode) return ctx.responseMode === 'caregiver' ? t('assisted', lang) : lang === 'en' ? 'Tap to select' : 'स्पर्श करून निवडा';
    if (micDenied) return t('mic.denied', lang);
    if (filterUnavailable || yamnetLoading) return '';
    if (ambientLockout) return t('noisy', lang);
    if (pendingDecision) return t('mic.checking', lang);
    if (heard) return t('mic.candidate', lang);
    if (noiseNotice) return t('noisy', lang);
    if (readyToMark) return t('mic.ready', lang);
    if (micStale) return t('mic.stale', lang);
    return activity && liveFrames ? t('mic.activity', lang) : t('mic.starting', lang);
  }
  const statusWord = status();
  const announcedStatus =
    statusWord === t('mic.denied', lang) ||
    statusWord === t('mic.ready', lang) ||
    statusWord === t('noisy', lang) ||
    statusWord === t('mic.starting', lang) ||
    statusWord === t('mic.candidate', lang) ||
    statusWord === t('mic.checking', lang) ||
    statusWord === t('mic.stale', lang) ||
    statusWord === t('assisted', lang)
      ? statusWord
      : '';
  const affirmedCopy = state.kind !== 'result' ? '' :
    state.source === 'partner' ? t('history.partner', lang) : t('confirm.affirmed', lang);
  const voiceCandidate =
    state.kind === 'result' && state.candidateSource === 'voice'
      ? (lang === 'en' ? 'Possible voice selection' : 'आवाजावरून शक्य निवड')
      : '';
  const shownResultLine = displayResultLine(resultLine, personName, lang);
  const shownCaption = displayMappedText(caption, lang);
  const announcement = announcementFor(state, ctx, [shownResultLine, voiceCandidate, affirmedCopy].filter(Boolean).join(' · '), lang);
  const activeAnswer = audioState === 'playing' ? answerPlaying : null;
  const offerPartner = voiceMode && state.kind === 'scan' && state.sustainedCount > 0;
  const page = state.kind === 'scan' ? pageOptions(ctx, state.level, state.categoryIndex, state.page) : [];
  const next = state.kind === 'scan' && !direct && !audioFailed && !pendingDecision ? page[state.index + 1] : undefined;
  const canTapSelect = state.kind === 'scan' && option && (!partnerMode || option.kind === 'call-bell');
  const statusPill = statusWord ? (
    <span className="status-pill" data-noise={noiseNotice || ambientLockout ? 'room' : undefined} data-layer={voiceMode && heard ? 'heard' : undefined}>{statusWord}</span>
  ) : null;
  const loadingLine = yamnetLoading ? <YamnetLoadingLine uiLang={lang} /> : null;
  const filterBanner = filterUnavailable ? (
    <div className="filter-banner" data-filter="unavailable" role="status">
      <p>{t('filter.unavailable', lang)}</p>
      <BigButton variant="sand" size="caregiver-sm" className="run-action" onPress={onUseTouch}>
        {t('touch.switch', lang)}
      </BigButton>
    </div>
  ) : null;

  const shownOptionLabel = option ? optionLabel(option, lang) : '';
  const cardBody = option ? (
    <>
      <div
        className={[
          'stage-frame',
          'bed-frame',
          state.kind === 'possible' ? 'stage-possible' : '',
          state.kind === 'scan' && state.phase === 'listening' ? 'bed-frame-live' : '',
        ]
          .filter(Boolean)
          .join(' ')}
        data-layer={state.kind === 'possible' ? 'selection' : undefined}
      >
        <OptionVisual option={option} alt="" iconSize={112} showPhotos={pictures} photoSize={size} />
        {state.kind === 'possible' ? <span className="stage-badge">{t('this', lang)}</span> : null}
      </div>
      <div className="run-copy">
        <h1 className={state.kind === 'readback' || state.kind === 'confirm' ? 'sr-only stage-label' : 'stage-label'}>
          {canTapSelect ? (
            <Button
              data-stage="true"
              aria-label={shownOptionLabel}
              data-option-kind={option.kind}
              className="stage-button"
              onPressStart={() => {
                if (option.kind !== 'call-bell' || !onCallBell) return;
                holdFired.current = false;
                clearHold();
                holdTimer.current = window.setTimeout(() => {
                  holdTimer.current = null;
                  holdFired.current = true;
                  onCallBell();
                }, 800);
              }}
              onPressEnd={clearHold}
              onPress={() => {
                if (option.kind === 'call-bell' && holdFired.current) return;
                onSelect(option.id);
              }}
            >
              {shownOptionLabel}
            </Button>
          ) : shownOptionLabel}
        </h1>
        {state.kind === 'readback' || state.kind === 'confirm' ? (
          <p
            ref={state.kind === 'confirm' ? questionRef : undefined}
            tabIndex={state.kind === 'confirm' ? -1 : undefined}
            className="readback-line"
          >
            {readbackLine(shownOptionLabel, lang)}
          </p>
        ) : null}
        {state.kind === 'result' && <>
          <p className="saved-line result-line" data-result="choice"><Check aria-hidden size={21} />{shownResultLine}</p>
          {voiceCandidate && <p>{voiceCandidate}</p>}
          <p className="result-line" data-result="affirmed">{affirmedCopy}</p>
        </>}
        {statusPill}
        {option && state.kind === 'scan' && !option.clip.recording && !option.clip.seedClipKey ? (
          <p className="run-note" data-voice="text-only">{t('partner.read', lang)}</p>
        ) : null}
        {state.kind === 'scan' && state.pendingLog?.outcome === 'unsure' && <p className="run-note">{lang === 'en' ? 'Not confirmed' : 'खात्री झाली नाही'}</p>}
        {state.kind === 'scan' && state.notice ? <p className="run-note">{t('ok.next', lang)}</p> : null}
        {shownCaption ? <p className="run-caption" role="status">{shownCaption}</p> : null}
      </div>
      {next && <div className="next-up">{lang === 'en' ? 'Next: ' : 'पुढे: '}<span>{optionLabel(next, lang)}</span></div>}
    </>
  ) : null;

  function clearHold() {
    if (holdTimer.current !== null) {
      window.clearTimeout(holdTimer.current);
      holdTimer.current = null;
    }
  }

  if (state.kind === 'callBell') {
    return (
      <main className="run call-bell-screen" data-flow-state="callBell" data-call-bell="active" data-audio-state={audioState} data-response-mode={ctx.responseMode} data-filter={filterUnavailable ? 'shown' : 'off'} data-yamnet-loading={yamnetLoading ? 'shown' : 'off'} data-input-mode={inputMode}>
        <LiveRegion text={t('cat.urgent', lang)} politeness="assertive" />
        <header className="bed-top"><span>{t('home.bell', lang)}</span><StopButton uiLang={lang} onPress={() => onCallBellStop?.()} size="caregiver" /></header>
        <h1 className="call-bell-title">{t('ui.callBell', lang)}</h1>
        {state.noiseNotice ? <p className="call-bell-noise">{t('noisy', lang)}</p> : null}
        {loadingLine}
        {filterBanner}
        <p>{t('home.bell.note', lang)}</p>
      </main>
    );
  }

  return (
    <main
      className="run"
      data-bedside={
        state.kind === 'prompt' || (state.kind === 'scan' && state.level === 'category') ? 'category' : 'item'
      }
      data-flow-state={state.kind === 'scan' ? `scan.${state.phase}` : state.kind}
      data-audio-state={audioState}
      data-response-mode={ctx.responseMode}
      data-bad-day={badDayMode || undefined}
      data-partner={partnerMode ? 'true' : undefined}
      data-voice={controls.indicator ?? 'idle'}
      data-filter={filterUnavailable ? 'shown' : 'off'}
      data-yamnet-loading={yamnetLoading ? 'shown' : 'off'}
      data-input-mode={inputMode}
    >
      <LiveRegion text={announcement.text} politeness={announcement.politeness} />
      <LiveRegion text={announcedStatus} />
      <header className="bed-top">
        <div className="bed-brand"><Logo size={32} />{t('wordmark', lang)}</div>
        <span className="bed-mode"><ModeIcon aria-hidden size={18} />{badDayMode ? t('ui.badDayActive', lang) : modeLabel}</span>
        <StopButton size="caregiver" uiLang={lang} onPress={onStop} />
      </header>
      {loadingLine}
      {filterBanner}
      {ambientLockout && (
        <section className="noise-lockout-card" data-lockout="ambient_noise_lockout" role="alert">
          <p className="noise-lockout-title">{t('noise.lockout', lang)}</p>
          <div className="noise-lockout-actions">
            {onUsePartner && (
              <BigButton variant="primary" size="caregiver" onPress={onUsePartner}>
                {t('noise.lockout.partner', lang)}
              </BigButton>
            )}
            {onUseCloseMic && (
              <BigButton variant="secondary" size="caregiver" onPress={onUseCloseMic}>
                {t('noise.lockout.closeMic', lang)}
              </BigButton>
            )}
          </div>
        </section>
      )}
      {!ambientLockout && offerPartner && onUsePartner && (
        <div className="filter-banner">
          <p role="status">{t('noisy.partner', lang)}</p>
          <BigButton onPress={onUsePartner}>{t('mode.partner', lang)}</BigButton>
        </div>
      )}
      {showLayers && voiceMode && meter && <MicMeter db={meter.db} threshold={meter.threshold} uiLang={lang} />}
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
            onCalibrate={voiceMode ? debug.onCalibrate : undefined}
            calibrating={debug.calibrating}
            traceLine={debug.traceLine}
            onExportTraces={debug.onExportTraces}
            exportError={debug.exportError}
          />
        </aside>
      ) : null}
      <div className="run-main bed-grid">
        <div className="run-stage" data-layer={state.kind === 'result' ? 'confirmed' : undefined}>
          {state.kind === 'prompt' ? (
            <div className="bed-card bed-prompt">
              <h1 className="stage-label">{lang === 'en' ? (ctx.promptLabelEn ?? t('prompt.what', 'en')) : ctx.promptLabel}</h1>
              {statusPill}
              {shownCaption ? (
                <p className="run-caption" role="status">
                  {shownCaption}
                </p>
              ) : null}
            </div>
          ) : null}
          {direct && <div className="touch-page">
            <h1>{lang === 'en' ? 'Tap to select' : 'स्पर्श करून निवडा'}</h1>
            {(state.kind === 'scan' && state.level === 'item'
              ? (ctx.categories[state.categoryIndex]?.pages.flat() ?? page)
              : page
            ).filter((entry) => entry.kind !== 'else' && entry.kind !== 'call-bell').map((entry) => (
              <button key={entry.id} onClick={() => onSelect(entry.id)}>
                <OptionVisual option={entry} alt="" iconSize={28} showPhotos={pictures} photoSize={size} />
                {optionLabel(entry, lang)}
              </button>
            ))}
          </div>}
          {!direct && option && <div className="bed-card">{cardBody}</div>}
        </div>
        <div className="run-side">
          <div className="run-controls">
            {state.kind === 'result' ? (
              <>
                <div className="answer-back" data-answer-back="true">
                  {answerBackIds.map((id) => (
                    <div key={id} className="answer-cell">
                      <BigButton
                        variant="secondary"
                        size="caregiver"
                        className="run-action answer-card"
                        onPress={() => onAnswerBack?.(id)}
                      >
                        <Volume2
                          aria-hidden="true"
                          size={22}
                          className={activeAnswer === id ? 'is-playing' : undefined}
                        />
                        <span>{t(`answer.${id}`, lang)}</span>
                      </BigButton>
                      {familyAnswers.includes(id) ? <small className="family-voice">{t('ui.familyVoice', lang)}</small> : null}
                    </div>
                  ))}
                </div>
                <div className="bed-quiet">
                  {controls.askAgain ? (
                    <BigButton variant="sand" size="caregiver" className="run-action" onPress={onRestart}>
                      {t('result.ask-again', lang)}
                    </BigButton>
                  ) : null}
                  {controls.done ? (
                    <BigButton variant="sand" size="caregiver" className="run-action" onPress={onStop}>
                      {t('result.done', lang)}
                    </BigButton>
                  ) : null}
                </div>
              </>
            ) : (
              <>
                {partnerMode && state.kind === 'scan' && option ? (
                  <div className="partner-bar" data-access="partner">
                    <BigButton icon={Check} className="partner-register" onPress={() => onPartnerRegister?.(option.id)}>
                      {t('partner.register', lang)}
                    </BigButton>
                    <div className="partner-nav">
                      <BigButton variant="secondary" icon={ArrowLeft} onPress={() => onPartnerPrev?.(option.id)}>
                        {t('nav.back', lang)}
                      </BigButton>
                      <BigButton variant="secondary" icon={RotateCcw} onPress={() => onPartnerReplay?.(option.id)}>
                        {t('partner.replay', lang)}
                      </BigButton>
                      <BigButton variant="secondary" icon={ArrowRight} className="nav-next" ariaLabel={t('partner.next', lang)} onPress={() => onPartnerNext?.(option.id)}>
                        {lang === 'en' ? 'Next' : 'पुढचा'}
                      </BigButton>
                    </div>
                    {controls.somethingElse && <BigButton variant="sand" className="partner-else" onPress={onSomethingElse}>
                      {t('cat.else', lang)}
                    </BigButton>}
                  </div>
                ) : null}
                {controls.somethingElse && !(partnerMode && state.kind === 'scan') ? (
                  <BigButton variant="primary" size="person" icon={ArrowRight} className="run-action" onPress={onSomethingElse}>
                    {t('cat.else', lang)}
                  </BigButton>
                ) : null}
                {controls.no ? (
                  <ConfirmBar
                    uiLang={lang}
                    onNo={onNo}
                    onYes={controls.yes ? onYes : undefined}
                    onUnsure={onUnsure}
                    onBack={onBack}
                    onElse={onSomethingElse}
                  />
                ) : null}
                {controls.restart ? (
                  <BigButton variant="primary" size="person" className="run-action" onPress={onRestart}>
                    {t('paused.restart', lang)}
                  </BigButton>
                ) : null}
                {state.kind === 'scan' && ctx.unvoiced
                  ? ctx.unvoiced.map((extra) => (
                      <BigButton
                        key={extra.id}
                        variant="sand"
                        size="person"
                        className="run-action"
                        onPress={() => onSelect(extra.id)}
                      >
                        {optionLabel(extra, lang)}
                      </BigButton>
                    ))
                  : null}
                {controls.retry && onRetry ? (
                  <BigButton variant="sand" size="person" className="run-action" onPress={onRetry}>
                    {audioFailed ? t('err.audio.retry', lang) : t('voice.again', lang)}
                  </BigButton>
                ) : null}
                {controls.useTouch ? (
                  <BigButton variant="sand" size="person" className="run-action" onPress={onUseTouch}>
                    {audioFailed ? t('err.audio.touch', lang) : t('touch.switch', lang)}
                  </BigButton>
                ) : null}
                {showMicAssist ? (
                  <BigButton variant="sand" size="person" className="run-action" onPress={onUseTouch}>
                    {t('err.audio.touch', lang)}
                  </BigButton>
                ) : null}

              </>
            )}
          </div>
        </div>
      </div>
      <p className="bed-foot">{t('footer', lang)}</p>
    </main>
  );
}
