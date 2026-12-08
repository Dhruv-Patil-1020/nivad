import { ArrowRight, AudioLines, Check } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { Button, type PressEvent } from 'react-aria-components';
import type { FlowContext, FlowState, Option } from '../../domain/flow/events';
import { pageOptions } from '../../domain/flow/options';
import {
  announcementFor,
  confirmHint,
  controlsFor,
  currentOption,
  levelLabel,
  progress,
  readbackLine,
  type IndicatorName,
} from '../../domain/flow/selectors';
import { photosShown } from '../../domain/photos';
import { mr } from '../../domain/strings.mr';
import type { AnswerBackId, PhotoSize } from '../../domain/types';
import { answerBackIds } from '../../storage/answerBacks';
import { useBlobUrl } from '../../hooks/useBlobUrl';
import type { MeterReading } from '../../hooks/useVocalSwitch';
import { JudgeInspector, type AudioDebugInfo } from '../components/JudgeInspector';
import { BigButton } from '../components/BigButton';
import { ConfirmBar } from '../components/ConfirmBar';
import { LiveRegion } from '../components/LiveRegion';
import { Logo } from '../components/Logo';
import { MicMeter } from '../components/MicMeter';
import { ProgressDots } from '../components/ProgressDots';
import { StopButton } from '../components/StopButton';
import { CategoryArt } from '../components/CategoryArt';
import { FallbackImage } from '../components/FallbackImage';
import { VoiceCanvas, type VoiceLevelSource, type VoicePhase } from '../components/VoiceCanvas';
import { iconFor } from '../icons';
import { resolvePublicPath } from '../publicUrl';
import './bedside.css';

export function YamnetLoadingLine() {
  return (
    <p className="yamnet-loading" role="status" aria-live="polite">
      {mr['filter.loading']}
    </p>
  );
}

type BedsideFlowProps = {
  state: FlowState;
  ctx: FlowContext;
  resultLine: string;
  audioState: 'playing' | 'idle';
  caption: string | null;
  showLayers?: boolean;
  meter?: MeterReading | null;
  heard?: boolean;
  debug?: AudioDebugInfo | null;
  level: VoiceLevelSource;
  onSelect: (optionId: string) => void;
  onSomethingElse: () => void;
  onYes: (event: PressEvent) => void;
  onNo: (event: PressEvent) => void;
  onUnsure: (event: PressEvent) => void;
  onBack: () => void;
  onStop: () => void;
  onRestart: () => void;
  onUseTouch: () => void;
  filterUnavailable?: boolean;
  yamnetLoading?: boolean;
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
    return (
      <span className="bed-category-art">
        <CategoryArt id={option.categoryId} showPhoto={showPhotos} />
      </span>
    );
  }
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

function voicePhase(state: FlowState): VoicePhase {
  if (state.kind === 'possible' || state.kind === 'readback' || state.kind === 'confirm' || state.kind === 'result') {
    return state.kind;
  }
  if (state.kind === 'scan' && state.phase === 'listening') return 'listening';
  return 'speaking';
}

/** One word per real state. The panel has a fixed size, so changing the word never moves the card. */
function voiceWord(state: FlowState, indicator: IndicatorName | null, ctx: FlowContext, heard: boolean): string {
  if (heard) return mr.heard;
  if (indicator === 'noisy') return mr.noisy;
  const voice = ctx.responseMode === 'voice' || ctx.responseMode === 'voice-caregiver-confirm';
  switch (state.kind) {
    case 'possible':
      return voice ? mr.heard : '';
    case 'confirm':
      return mr['ui.confirm'];
    case 'result':
      return state.play === 'done' ? '' : mr['voice.speaking'];
    case 'scan':
      return state.phase === 'listening' ? mr.listen : mr['voice.speaking'];
    default:
      return mr['voice.speaking'];
  }
}

function dotProgress(state: FlowState, ctx: FlowContext): { index: number; total: number } | null {
  const live = progress(state, ctx);
  if (live) return live;
  if (state.kind !== 'result') return null;
  const category = ctx.categories.find((entry) => entry.option.categoryId === state.categoryId);
  for (const page of category?.pages ?? []) {
    const index = page.findIndex((entry) => entry.id === state.option.id);
    if (index >= 0) return { index: index + 1, total: page.length };
  }
  return null;
}

export function BedsideFlow({
  state,
  ctx,
  resultLine,
  audioState,
  caption,
  showLayers = false,
  meter = null,
  heard = false,
  debug = null,
  level,
  onSelect,
  onSomethingElse,
  onYes,
  onNo,
  onUnsure,
  onBack,
  onStop,
  onRestart,
  onUseTouch,
  filterUnavailable = false,
  yamnetLoading = false,
  inputMode = 'idle',
  showPhotos = false,
  photoSize = 'off',
  badDayMode = false,
  onToggleBadDay,
  onOpenToday,
  onCallBell,
  onCallBellStop,
  onAnswerBack,
  familyAnswers = [],
  answerPlaying,
}: BedsideFlowProps) {
  const pictures = photosShown({ photosEnabled: showPhotos, photoSize: showPhotos ? photoSize : 'off' });
  const size: PhotoSize = pictures ? photoSize : 'off';
  const holdTimer = useRef<number | null>(null);
  const holdFired = useRef(false);
  const option = currentOption(state, ctx);
  useEffect(() => {
    return () => {
      if (holdTimer.current !== null) window.clearTimeout(holdTimer.current);
    };
  }, [option?.id, state.kind]);
  const controls = controlsFor(state, ctx);
  const announcement = announcementFor(state, ctx, resultLine);
  const phase = voicePhase(state);
  const word = voiceWord(state, controls.indicator, ctx, heard);
  const dots = dotProgress(state, ctx);
  const hint = state.kind === 'confirm' ? confirmHint(state.heardHa, ctx.responseMode) : '';
  const ignoredHa = state.kind === 'confirm' && state.heardHa;
  const activeAnswer = audioState === 'playing' ? answerPlaying : null;
  const suggest = 'suggestTouch' in state && state.suggestTouch;
  const place =
    state.kind === 'scan' || state.kind === 'possible' || state.kind === 'readback' || state.kind === 'confirm'
      ? state
      : null;
  const queueLevel = state.kind === 'scan' ? state.level : 'item';
  const upcoming =
    place && option
      ? pageOptions(ctx, queueLevel, place.categoryIndex, place.page).filter(
          (entry) =>
            (entry.kind === 'item' || entry.kind === 'category' || entry.kind === 'call-bell') &&
            entry.id !== option.id,
        )
      : [];
  const showQueue = state.kind === 'scan' && upcoming.length > 0;
  const canTapSelect = state.kind === 'scan' && option;
  const loadingLine = yamnetLoading ? <YamnetLoadingLine /> : null;
  const filterBanner = filterUnavailable ? (
    <div className="filter-banner" data-filter="unavailable" role="status">
      <p>{mr['filter.unavailable']}</p>
      <BigButton variant="sand" size="caregiver-sm" className="run-action" onPress={onUseTouch}>
        {mr['touch.switch']}
      </BigButton>
    </div>
  ) : null;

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
        {state.kind === 'possible' ? <span className="stage-badge">{mr.this}</span> : null}
      </div>
      <div className="run-copy">
        <h1 className="stage-label">{option.labelMr}</h1>
        {state.kind === 'readback' || state.kind === 'confirm' ? (
          <p className="readback-line">{readbackLine(option.labelMr)}</p>
        ) : null}
        {hint ? (
          <p
            className={ignoredHa ? 'run-hint run-hint-quiet' : 'run-hint'}
            data-ignored-ha={ignoredHa ? 'true' : undefined}
            data-ignored-confirm-sounds={state.kind === 'confirm' && state.heardHa ? state.ignoredConfirmSounds : undefined}
          >
            <span>{hint}</span>
            {ignoredHa && state.kind === 'confirm' ? (
              <span className="bed-ignored-count" aria-hidden="true">{state.ignoredConfirmSounds}</span>
            ) : null}
          </p>
        ) : null}
        {state.kind === 'result' ? <p className="result-line">{resultLine}</p> : null}
        {state.kind === 'scan' && state.notice ? <p className="run-note">{mr['ok.next']}</p> : null}
        {suggest ? <p className="run-note">{mr['noisy.suggest']}</p> : null}
        {caption ? <p className="run-caption">{caption}</p> : null}
      </div>
      {state.kind === 'result' ? (
        <div className="bed-told">
          <Check aria-hidden="true" absoluteStrokeWidth size={28} strokeWidth={2.5} />
          <span>{mr['result.told']}</span>
        </div>
      ) : null}
    </>
  ) : null;

  const voice = (
    <VoiceCanvas phase={phase} word={word} heard={heard} level={level} />
  );

  function clearHold() {
    if (holdTimer.current !== null) {
      window.clearTimeout(holdTimer.current);
      holdTimer.current = null;
    }
  }

  if (state.kind === 'callBell') {
    return (
      <main className="run call-bell-screen" data-flow-state="callBell" data-call-bell="active" data-audio-state={audioState} data-response-mode={ctx.responseMode} data-filter={filterUnavailable ? 'shown' : 'off'} data-yamnet-loading={yamnetLoading ? 'shown' : 'off'} data-input-mode={inputMode}>
        <LiveRegion text={mr['cat.urgent']} politeness="assertive" />
        <div className="call-bell-rings" aria-hidden="true"><span /></div>
        <h1 className="call-bell-title">{mr['ui.callBell']}</h1>
        {state.noiseNotice ? <p className="call-bell-noise">{mr.noisy}</p> : null}
        {loadingLine}
        {filterBanner}
        <BigButton variant="danger" size="person" className="call-bell-stop" onPress={() => onCallBellStop?.()}>
          {mr['callbell.stop']}
        </BigButton>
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
      data-voice={controls.indicator ?? 'idle'}
      data-filter={filterUnavailable ? 'shown' : 'off'}
      data-yamnet-loading={yamnetLoading ? 'shown' : 'off'}
      data-input-mode={inputMode}
    >
      <LiveRegion text={announcement.text} politeness={announcement.politeness} />
      {loadingLine}
      {filterBanner}
      <header className="bed-top">
        <div className="bed-brand">
          <Logo size={36} />
          <span className="wordmark">{mr.wordmark}</span>
          <span className="bed-pill-cat">{badDayMode ? mr['ui.badDayActive'] : levelLabel(state, ctx)}</span>
        </div>
        <div className="bed-tools">
          {onOpenToday ? (
            <button type="button" className="bed-tool" onClick={onOpenToday}>
              {mr['today.drawer']}
            </button>
          ) : null}
          {onToggleBadDay ? (
            <button type="button" className="bed-tool" aria-pressed={badDayMode} onClick={onToggleBadDay}>
              {mr['badDay.toggle']}
            </button>
          ) : null}
        </div>
        {dots ? (
          <ProgressDots
            index={dots.index}
            total={dots.total}
            className="bed-progress"
            quiet={state.kind === 'result'}
          />
        ) : (
          <span />
        )}
      </header>
      {showLayers ? <MicMeter db={meter?.db ?? -80} threshold={meter?.threshold ?? null} /> : null}
      {debug ? (
        <aside className="audio-debug" data-audio-debug="true">
          <JudgeInspector
            compact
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
            events={debug.events}
            onCalibrate={debug.onCalibrate}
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
              <h1 className="stage-label">{ctx.promptLabel}</h1>
            </div>
          ) : null}
          {option && canTapSelect ? (
            <Button
              data-stage="true"
              data-option-kind={option.kind}
              className="stage-button bed-card"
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
              {cardBody}
            </Button>
          ) : null}
          {option && !canTapSelect ? <div className="bed-card">{cardBody}</div> : null}
        </div>
        <div className="bed-voice-slot">{voice}</div>
        <ul className="bed-queue" data-hidden={showQueue ? 'false' : 'true'} aria-hidden="true">
          {showQueue
            ? upcoming.map((entry) => (
                <li key={entry.id}>
                  <span className="bed-pill">
                    <span className="bed-pill-photo">
                      <OptionVisual option={entry} alt="" iconSize={22} showPhotos={pictures} photoSize={size} />
                    </span>
                    <span>{entry.labelMr}</span>
                  </span>
                </li>
              ))
            : null}
        </ul>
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
                        <AudioLines
                          aria-hidden="true"
                          size={22}
                          className={activeAnswer === id ? 'answer-wave is-playing' : 'answer-wave'}
                        />
                        <span>{mr[`answer.${id}`]}</span>
                      </BigButton>
                      {familyAnswers.includes(id) ? <small className="family-voice">{mr['ui.familyVoice']}</small> : null}
                    </div>
                  ))}
                </div>
                <div className="bed-quiet">
                  {controls.askAgain ? (
                    <BigButton variant="sand" size="caregiver" className="run-action" onPress={onRestart}>
                      {mr['result.ask-again']}
                    </BigButton>
                  ) : null}
                  {controls.done ? (
                    <BigButton variant="sand" size="caregiver" className="run-action" onPress={onStop}>
                      {mr['result.done']}
                    </BigButton>
                  ) : null}
                  {controls.stop ? <StopButton size="caregiver" onPress={onStop} /> : null}
                </div>
              </>
            ) : (
              <>
                {controls.somethingElse ? (
                  <BigButton variant="terracotta" size="person" icon={ArrowRight} className="run-action" onPress={onSomethingElse}>
                    {mr['cat.else']}
                  </BigButton>
                ) : null}
                {controls.no ? (
                  <ConfirmBar
                    onNo={onNo}
                    onYes={controls.yes ? onYes : undefined}
                    onUnsure={onUnsure}
                    onBack={() => onBack()}
                    stop={controls.stop ? <StopButton onPress={onStop} /> : null}
                  />
                ) : null}
                {controls.restart ? (
                  <BigButton variant="terracotta" size="person" className="run-action" onPress={onRestart}>
                    {mr['paused.restart']}
                  </BigButton>
                ) : null}
                {controls.useTouch ? (
                  <BigButton variant="sand" size="person" className="run-action" onPress={onUseTouch}>
                    {mr['touch.switch']}
                  </BigButton>
                ) : null}
                {controls.stop && !controls.no ? <StopButton onPress={onStop} /> : null}
              </>
            )}
          </div>
        </div>
      </div>
      <p className="bed-foot">{mr.footer}</p>
    </main>
  );
}
