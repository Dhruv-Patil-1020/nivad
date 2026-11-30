import { useEffect, useRef, useState } from 'react';
import { isVoiceMode } from '../../audio/input/micStream';
import { mr } from '../../domain/strings.mr';
import { readRunOverride } from '../../domain/flow/testOverride';
import { currentOption, flowStateName, keyAction } from '../../domain/flow/selectors';
import type { CategoryId } from '../../domain/types';
import type { Event, MicErrorReason } from '../../domain/flow/events';
import { useFlowRunner } from '../../hooks/useFlowRunner';
import { useSettingsState } from '../../hooks/useSettings';
import { useVocalSwitch } from '../../hooks/useVocalSwitch';
import { resolveResponseMode } from '../../storage/sessionMode';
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
  const [touchNow, setTouchNow] = useState(false);
  const [micError, setMicError] = useState<MicErrorReason | null>(null);
  const search = typeof window === 'undefined' ? '' : window.location.search;
  const override = readRunOverride(search);
  const mode = touchNow ? 'touch' : resolveResponseMode(override.mode, settings.responseMode);
  const dispatchRef = useRef<(event: Event) => void>(() => undefined);
  const vocal = useVocalSwitch({
    enabled: settingsLoaded && isVoiceMode(mode),
    noiseSuppression: settings.noiseSuppression,
    onSound: () => dispatchRef.current({ type: 'SOUND' }),
    onSustained: () => dispatchRef.current({ type: 'SUSTAINED_NOISE' }),
    onError: (reason) => setMicError(reason),
  });
  const runner = useFlowRunner({
    initialGuessId,
    initialCategoryId,
    onStopped: onHome,
    mic: vocal.mic,
  });
  dispatchRef.current = runner.dispatch;

  useEffect(() => {
    if (!micError || !runner.ready) return;
    dispatchRef.current({ type: 'MIC_ERROR', reason: micError });
  }, [micError, runner.ready]);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const target = event.target instanceof HTMLElement ? event.target : null;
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
  }, [runner]);

  if (!runner.ctx) {
    return (
      <div className="run" data-flow-state={flowStateName(runner.state)} data-audio-state={runner.audioState}>
        <LiveRegion text={mr['prompt.what']} />
        <div className="run-controls">
          <StopButton onPress={runner.stop} />
        </div>
      </div>
    );
  }

  const categoryId =
    runner.state.kind === 'somethingElse'
      ? runner.state.categoryId
      : runner.state.kind === 'scan' && runner.state.level === 'item'
        ? (runner.ctx.categories[runner.state.categoryIndex]?.option.categoryId ?? null)
        : null;

  return (
    <CommunicateView
      state={runner.state}
      ctx={runner.ctx}
      resultLine={settings.resultLine}
      audioState={runner.audioState}
      caption={runner.caption}
      showLayers={isVoiceMode(mode)}
      meter={vocal.meter}
      heard={vocal.heard}
      debug={settings.audioDebug ? { floor: vocal.meter?.floor ?? null, events: vocal.events } : null}
      onSelect={runner.select}
      onSomethingElse={runner.somethingElse}
      onYes={runner.confirmYes}
      onNo={runner.confirmNo}
      confirmPointerGuardMs={confirmPointerGuardMs(override.testTiming)}
      onStop={runner.stop}
      onRestart={runner.restart}
      onAddItem={() => onAddItem(categoryId)}
      onUseTouch={() => {
        setTouchNow(true);
        runner.switchToTouch();
      }}
      level={{ readLevel: vocal.readLevel }}
    />
  );
}
