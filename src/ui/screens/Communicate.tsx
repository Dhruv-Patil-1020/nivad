import { useEffect } from 'react';
import { mr } from '../../domain/strings.mr';
import { currentOption, flowStateName, keyAction } from '../../domain/flow/selectors';
import type { CategoryId } from '../../domain/types';
import { useFlowRunner } from '../../hooks/useFlowRunner';
import { useSettings } from '../../hooks/useSettings';
import { LiveRegion } from '../components/LiveRegion';
import { StopButton } from '../components/StopButton';
import { CommunicateView } from './CommunicateView';
import './communicate.css';

type CommunicateProps = {
  initialGuessId?: string | null;
  onHome: () => void;
  onAddItem: (categoryId: CategoryId | null) => void;
};

export function Communicate({ initialGuessId = null, onHome, onAddItem }: CommunicateProps) {
  const settings = useSettings();
  const runner = useFlowRunner({
    initialGuessId,
    onStopped: onHome,
  });

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const target = event.target instanceof HTMLElement ? event.target : null;
      const inField = Boolean(target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable));
      const onOtherButton = Boolean(target?.closest('button') && !target.closest('[data-stage]'));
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
      onSelect={runner.select}
      onSomethingElse={runner.somethingElse}
      onYes={runner.confirmYes}
      onNo={runner.confirmNo}
      onStop={runner.stop}
      onRestart={runner.restart}
      onAddItem={() => onAddItem(categoryId)}
      onUseTouch={() => {
        void runner.switchToTouch();
      }}
    />
  );
}
