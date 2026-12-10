import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { CASCADE_VERDICTS } from '../../audio/input/cascadeGate';
import { initialState, reduce } from '../../domain/flow/machine';
import { buildFlowContext } from '../../domain/flow/options';
import type { Item } from '../../domain/types';
import { JudgeInspector } from '../components/JudgeInspector';
import { BedsideFlow } from './BedsideFlow';
import { MicDebug } from './MicDebug';

const stick: Item = {
  id: 'stick',
  categoryId: 'needs',
  labelMr: 'काठी',
  defaultOrder: 0,
  archived: false,
  createdAt: 0,
  updatedAt: 0,
  icon: 'Package',
};

const verdicts = Object.values(CASCADE_VERDICTS);

describe('MicDebug verdicts', () => {
  it('shows each Marathi verdict on the inspector pill', () => {
    for (const verdict of verdicts) {
      const view = render(
        <JudgeInspector
          db={-18}
          floor={-48}
          threshold={-33}
          yamnetStatus="ready"
          yamnetTop={[
            { label: 'Speech', score: 0.4 },
            { label: 'Silence', score: 0.2 },
            { label: 'Cough', score: 0.1 },
          ]}
          personalScore={0.81}
          personalThreshold={0.62}
          p50={12}
          p95={40}
          fsm="scan.listening"
          verdict={verdict}
        />,
      );
      expect(screen.getByTestId('judge-verdict')).toHaveTextContent(verdict);
      view.unmount();
    }
  });

  it('puts the room calibrate control on the debug screen', () => {
    render(<MicDebug />);
    expect(screen.getByRole('button', { name: 'मायक्रोफोन सुरू करा' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '३ सेकंद खोली' })).toBeInTheDocument();
    expect(screen.getByTestId('judge-verdict')).toHaveTextContent('—');
  });

  it('shows the bedside overlay only while debug is on', () => {
    const ctx = buildFlowContext({
      items: [stick],
      responseMode: 'voice-caregiver-confirm',
      cycles: 1,
      itemsPerPage: 4,
      listenMs: 2500,
    });
    const state = reduce(reduce(initialState, { type: 'START' }, ctx), { type: 'CLIP_ENDED' }, ctx);
    const actions = {
      onSelect: () => undefined,
      onSomethingElse: () => undefined,
      onYes: () => undefined,
      onNo: () => undefined,
      onUnsure: () => undefined,
      onBack: () => undefined,
      onStop: () => undefined,
      onRestart: () => undefined,
      onUseTouch: () => undefined,
    };
    const shown = render(
      <BedsideFlow
        state={state}
        ctx={ctx}
        resultLine="आबांनी हे निवडलं"
        audioState="idle"
        caption={null}
        level={{ readLevel: () => 0 }}
        debug={{
          floor: -50,
          events: [],
          fsm: 'scan.listening',
          verdict: 'हा: खूण केली',
          onCalibrate: () => undefined,
        }}
        {...actions}
      />,
    );
    expect(shown.getByTestId('judge-verdict')).toHaveTextContent('हा: खूण केली');
    expect(shown.getByRole('button', { name: '३ सेकंद खोली' })).toBeInTheDocument();
    expect(shown.container.querySelector('[data-judge-fsm="scan.listening"]')).not.toBeNull();
    shown.unmount();
    const hidden = render(
      <BedsideFlow
        state={state}
        ctx={ctx}
        resultLine="आबांनी हे निवडलं"
        audioState="idle"
        caption={null}
        level={{ readLevel: () => 0 }}
        {...actions}
      />,
    );
    expect(hidden.queryByTestId('judge-verdict')).toBeNull();
  });
});
