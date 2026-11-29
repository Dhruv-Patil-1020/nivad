import { Check, Plus, RotateCw, X } from 'lucide-react';
import { useRef } from 'react';
import type { PressEvent } from 'react-aria-components';
import type { FlowContext, FlowState, MicErrorReason } from '../../domain/flow/events';
import {
  announcementFor,
  confirmHint,
  controlsFor,
  currentOption,
  errorSentence,
  levelLabel,
  progress,
  readbackLine,
} from '../../domain/flow/selectors';
import { mr } from '../../domain/strings.mr';
import { BigButton } from '../components/BigButton';
import { ErrorBanner } from '../components/ErrorBanner';
import { MicMeter } from '../components/MicMeter';
import type { MeterReading } from '../../hooks/useVocalSwitch';
import { ListeningIndicator } from '../components/ListeningIndicator';
import { LiveRegion } from '../components/LiveRegion';
import { OptionStage } from '../components/OptionStage';
import { ProgressDots } from '../components/ProgressDots';
import { StopButton } from '../components/StopButton';
import { Result } from './Result';

export type CommunicateActions = {
  onSelect: (optionId: string) => void;
  onSomethingElse: () => void;
  onYes: () => void;
  onNo: () => void;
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
  audioState: 'playing' | 'idle';
  caption: string | null;
  showLayers?: boolean;
  meter?: MeterReading | null;
  heard?: boolean;
  debug?: { floor: number | null; events: string[] } | null;
  confirmPointerGuardMs?: number;
};

const errorEnglish: Record<MicErrorReason, string> = {
  denied: 'Microphone blocked. Use touch, or allow the mic in browser settings.',
  missing: 'No microphone available.',
  busy: 'No microphone available.',
};

export function CommunicateView({
  state,
  ctx,
  resultLine,
  audioState,
  caption,
  showLayers = false,
  meter = null,
  heard = false,
  debug = null,
  onSelect,
  onSomethingElse,
  onYes,
  onNo,
  onStop,
  onRestart,
  onAddItem,
  onUseTouch,
  confirmPointerGuardMs: guardMs = CONFIRM_POINTER_GUARD_MS,
}: CommunicateViewProps) {
  const confirmOpenedAt = useRef<number | null>(null);
  const confirmWasOpen = useRef(false);
  const confirmOpen = state.kind === 'confirm';
  if (confirmOpen && !confirmWasOpen.current) confirmOpenedAt.current = performance.now();
  if (!confirmOpen) confirmOpenedAt.current = null;
  confirmWasOpen.current = confirmOpen;

  function onConfirmPress(action: () => void) {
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
      action();
    };
  }

  const controls = controlsFor(state);
  const option = currentOption(state, ctx);
  const dots = progress(state, ctx);
  const announcement = announcementFor(state, ctx, resultLine);
  const hint = state.kind === 'confirm' ? confirmHint(state.heardHa, ctx.responseMode) : '';
  const frame =
    state.kind === 'scan'
      ? state.phase
      : state.kind === 'possible'
        ? 'possible'
        : state.kind === 'readback' || state.kind === 'confirm'
          ? 'readback'
          : 'speaking';
  const suggest = 'suggestTouch' in state && state.suggestTouch;

  return (
    <div className="run" data-flow-state={state.kind === 'scan' ? `scan.${state.phase}` : state.kind} data-audio-state={audioState}>
      <LiveRegion text={announcement.text} politeness={announcement.politeness} />
      <header className="run-header">
        <p>{levelLabel(state, ctx)}</p>
        {dots ? <ProgressDots index={dots.index} total={dots.total} /> : <span />}
      </header>
      {showLayers ? <MicMeter db={meter?.db ?? -80} threshold={meter?.threshold ?? null} /> : null}
      {heard ? (
        <p data-layer="heard" className="run-heard">
          {mr.heard}
        </p>
      ) : null}
      {debug ? (
        <aside className="audio-debug" data-audio-debug="true">
          <p>
            {mr['debug.level']} {meter ? meter.db.toFixed(0) : '—'}
          </p>
          <p>
            {mr['debug.threshold']} {meter ? meter.threshold.toFixed(0) : '—'}
          </p>
          <p>
            {mr['debug.floor']} {debug.floor === null ? '—' : debug.floor.toFixed(0)}
          </p>
          <p>
            {mr['debug.events']} {debug.events.join(', ') || '—'}
          </p>
        </aside>
      ) : null}
      <div className="run-main">
        <div className="run-stage">
          {state.kind === 'prompt' ? <h1 className="prompt-title">{ctx.promptLabel}</h1> : null}
          {option && state.kind !== 'result' && state.kind !== 'prompt' ? (
            <OptionStage
              option={option}
              frame={frame}
              badge={state.kind === 'possible' ? mr.this : state.kind === 'readback' ? '?' : undefined}
              onSelect={state.kind === 'scan' ? () => onSelect(option.id) : undefined}
            />
          ) : null}
          {state.kind === 'scan' && state.notice ? <p className="run-note">{mr['ok.next']}</p> : null}
          {state.kind === 'result' ? (
            <div data-layer="confirmed">
              <Result option={state.option} />
            </div>
          ) : null}
          {state.kind === 'somethingElse' ? (
            <div className="caregiver-panel">
              <h1 className="prompt-title">{mr['cat.else']}</h1>
              <BigButton icon={Plus} onPress={onAddItem}>
                {mr['else.add']}
              </BigButton>
              <BigButton variant="secondary" icon={RotateCw} onPress={onRestart}>
                {mr['paused.restart']}
              </BigButton>
            </div>
          ) : null}
          {state.kind === 'paused' ? <h1 className="prompt-title">{mr['paused.ask']}</h1> : null}
          {state.kind === 'error' ? (
            <ErrorBanner
              message={errorSentence(state.reason)}
              nextStep={mr['touch.switch']}
              english={errorEnglish[state.reason]}
            />
          ) : null}
          {suggest ? <p className="run-note">{mr['noisy.suggest']}</p> : null}
          {caption ? <p className="run-caption">{caption}</p> : null}
        </div>
        <div className="run-copy">
          {option && state.kind !== 'prompt' ? <p className="stage-label">{option.labelMr}</p> : null}
          {(state.kind === 'readback' || state.kind === 'confirm') && option ? (
            <p className="readback-line">{readbackLine(option.labelMr)}</p>
          ) : null}
          {state.kind === 'result' ? <p className="result-line">{resultLine}</p> : null}
          {hint ? <p className="run-hint">{hint}</p> : null}
        </div>
        <div className="run-side">
          <div className="run-controls">
            {controls.somethingElse ? (
              <BigButton variant="secondary" size="person" icon={RotateCw} className="run-action" onPress={onSomethingElse}>
                {mr['cat.else']}
              </BigButton>
            ) : null}
            {controls.no ? (
              <BigButton variant="secondary" size="person" icon={X} className="run-action run-no" onPress={onConfirmPress(onNo)}>
                {mr['confirm.no']}
              </BigButton>
            ) : null}
            {controls.yes ? (
              <BigButton variant="confirm" size="person" icon={Check} className="run-action run-yes" onPress={onConfirmPress(onYes)}>
                {mr['confirm.yes']}
              </BigButton>
            ) : null}
            {controls.restart ? (
              <BigButton variant="primary" size="person" icon={RotateCw} className="run-action" onPress={onRestart}>
                {mr['paused.restart']}
              </BigButton>
            ) : null}
            {controls.askAgain ? (
              <BigButton variant="secondary" size="person" icon={RotateCw} className="run-action" onPress={onRestart}>
                {mr['result.ask-again']}
              </BigButton>
            ) : null}
            {controls.done ? (
              <BigButton variant="primary" size="person" icon={Check} className="run-action" onPress={onStop}>
                {mr['result.done']}
              </BigButton>
            ) : null}
            {controls.useTouch ? (
              <BigButton variant="secondary" size="person" className="run-action" onPress={onUseTouch}>
                {mr['touch.switch']}
              </BigButton>
            ) : null}
            {controls.indicator && !controls.yes ? <ListeningIndicator name={controls.indicator} /> : null}
            {controls.stop ? <StopButton onPress={onStop} /> : null}
          </div>
        </div>
      </div>
    </div>
  );
}
