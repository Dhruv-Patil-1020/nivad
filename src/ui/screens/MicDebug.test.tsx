import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CASCADE_VERDICTS } from '../../audio/input/cascadeGate';
import { initialState, reduce } from '../../domain/flow/machine';
import { buildFlowContext } from '../../domain/flow/options';
import { mr } from '../../domain/strings.mr';
import type { Item } from '../../domain/types';
import { db } from '../../storage/db';
import { JudgeInspector } from '../components/JudgeInspector';
import { BedsideFlow } from './BedsideFlow';
import { MicDebug } from './MicDebug';

beforeEach(async () => {
  await db.delete();
  await db.open();
});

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
  it('translates labels and verdicts cleanly when uiLang is en', () => {
    render(
      <JudgeInspector
        uiLang="en"
        db={-18}
        floor={-48}
        threshold={-33}
        yamnetStatus="ready"
        yamnetTop={[{ label: 'Speech', score: 0.85 }]}
        personalScore={0.81}
        personalThreshold={0.62}
        p50={12}
        p95={40}
        fsm="scan.listening"
        verdict={CASCADE_VERDICTS.accept}
        micPreset="close_mic"
      />,
    );
    expect(screen.getByTestId('judge-verdict')).toHaveTextContent('Ha: accepted');
    expect(screen.getByText(/Level -18.0/)).toBeInTheDocument();
    expect(screen.getByText(/Mic mode Close mic/)).toBeInTheDocument();
  });

  it('shows each Marathi verdict on the inspector pill', () => {
    for (const verdict of verdicts) {
      const view = render(
        <JudgeInspector
          uiLang="mr"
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

  it('puts the room calibrate control on the debug screen', async () => {
    render(<MicDebug />);
    expect(await screen.findByRole('button', { name: 'मायक्रोफोन सुरू करा' })).toBeInTheDocument();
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
        uiLang="mr"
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
        uiLang="mr"
        audioState="idle"
        caption={null}
        level={{ readLevel: () => 0 }}
        {...actions}
      />,
    );
    expect(hidden.queryByTestId('judge-verdict')).toBeNull();
  });

  describe('error mapping', () => {
    const originalDevices = navigator.mediaDevices;

    afterEach(() => {
      Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: originalDevices });
      vi.restoreAllMocks();
    });

    it('maps an unexpected Error("boom") to Marathi UI text', async () => {
      Object.defineProperty(navigator, 'mediaDevices', {
        configurable: true,
        value: {
          getUserMedia: vi.fn(async () => {
            throw new Error('boom');
          }),
        },
      });
      const user = userEvent.setup();
      render(<MicDebug />);
      await user.click(await screen.findByRole('button', { name: mr['debug.start'] }));
      const alert = await screen.findByRole('alert');
      await waitFor(() => expect(alert).toHaveTextContent(mr['err.mic-busy']));
      expect(alert.textContent).not.toContain('boom');
    });
  });
});
