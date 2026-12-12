import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { FlowState } from '../../domain/flow/events';
import { initialState, reduce } from '../../domain/flow/machine';
import { buildFlowContext, callBellOption } from '../../domain/flow/options';
import { flowStateName } from '../../domain/flow/selectors';
import { readRunOverride } from '../../domain/flow/testOverride';
import { mr } from '../../domain/strings.mr';
import type { Item } from '../../domain/types';
import { CommunicateView, confirmPointerGuardMs, type CommunicateActions } from './CommunicateView';

const stick: Item = {
  id: 'stick',
  categoryId: 'needs',
  labelMr: 'काठी',
  labelEn: 'Walking stick',
  defaultOrder: 0,
  archived: false,
  createdAt: 0,
  updatedAt: 0,
  icon: 'Package',
};

const ctx = buildFlowContext({
  items: [stick],
  responseMode: 'touch',
  cycles: 1,
  itemsPerPage: 4,
  listenMs: 2500,
});

function actions(over: Partial<CommunicateActions> = {}): CommunicateActions {
  return {
    onSelect: () => undefined,
    onSomethingElse: () => undefined,
    onYes: () => undefined,
    onNo: () => undefined,
    onUnsure: () => undefined,
    onBack: () => undefined,
    onCallBell: () => undefined,
    onCallBellStop: () => undefined,
    onAnswerBack: () => undefined,
    onReplayCategory: vi.fn(),
    onUsePartner: vi.fn(),
    onOpenToday: () => undefined,
    onToggleBadDay: () => undefined,
    badDayMode: false,
    showPhotos: false,
    photoSize: 'off',
    onStop: () => undefined,
    onRestart: () => undefined,
    onAddItem: () => undefined,
    onUseTouch: () => undefined,
    ...over,
  };
}

function renderState(
  state: FlowState,
  over: Partial<CommunicateActions> & { confirmPointerGuardMs?: number; uiLang?: 'en' | 'mr' } = {},
) {
  const { confirmPointerGuardMs: guardMs, uiLang = 'mr', ...actionOver } = over;
  return render(
    <CommunicateView
      state={state}
      ctx={ctx}
      resultLine={mr['result.line']}
      uiLang={uiLang}
      audioState="idle"
      caption={null}
      {...(guardMs === undefined ? {} : { confirmPointerGuardMs: guardMs })}
      {...actions(actionOver)}
    />,
  );
}

function confirmState(): FlowState {
  const prompt = reduce(initialState, { type: 'START' }, ctx);
  const speaking = reduce(prompt, { type: 'CLIP_ENDED' }, ctx);
  const items = reduce(speaking, { type: 'TOUCH_SELECT', optionId: 'needs' }, ctx);
  return reduce(reduce(reduce(items, { type: 'TOUCH_SELECT', optionId: 'stick' }, ctx), { type: 'CLIP_ENDED' }, ctx), {
    type: 'CLIP_ENDED',
  }, ctx);
}

function states(): FlowState[] {
  const prompt = reduce(initialState, { type: 'START' }, ctx);
  const speaking = reduce(prompt, { type: 'CLIP_ENDED' }, ctx);
  const listening = reduce(speaking, { type: 'CLIP_ENDED' }, ctx);
  const items = reduce(speaking, { type: 'TOUCH_SELECT', optionId: 'needs' }, ctx);
  const possible = reduce(items, { type: 'TOUCH_SELECT', optionId: 'stick' }, ctx);
  const readback = reduce(possible, { type: 'CLIP_ENDED' }, ctx);
  const confirm = reduce(readback, { type: 'CLIP_ENDED' }, ctx);
  const result = reduce(confirm, { type: 'CONFIRM_YES', source: 'caregiver' }, ctx);
  return [
    prompt,
    speaking,
    listening,
    possible,
    readback,
    confirm,
    result,
    reduce(speaking, { type: 'SOMETHING_ELSE' }, ctx),
    { kind: 'paused' },
    { kind: 'error', reason: 'denied' },
  ];
}

function offerBell(base: typeof ctx) {
  return { ...base, rootOptions: [callBellOption(), ...base.rootOptions.filter((option) => option.kind !== 'call-bell')] };
}

describe('Communicate controls', () => {
  it('lists only the skipped Marathi items and wires each checkpoint action', async () => {
    const user = userEvent.setup();
    const categoryIndex = ctx.categories.findIndex(category => category.option.id === 'needs');
    const replay = vi.fn(), back = vi.fn(), today = vi.fn(), stop = vi.fn();
    renderState({ kind: 'categoryExhausted', categoryIndex }, {
      onReplayCategory: replay, onBack: back, onOpenToday: today, onStop: stop,
    });
    expect(screen.getByRole('heading', { name: mr['exhausted.heading'] })).toBeVisible();
    expect(screen.getAllByRole('listitem').map(item => item.textContent)).toEqual(['काठी']);
    for (const [label, action] of [
      [mr['exhausted.replay'], replay], [mr['exhausted.other'], back],
      [mr['exhausted.today'], today], [mr.stop, stop],
    ] as const) {
      await user.click(screen.getByRole('button', { name: label }));
      expect(action).toHaveBeenCalledOnce();
    }
  });

  it('renders Yes — Correct without any language toggle in English confirm mode', () => {
    renderState(confirmState(), { uiLang: 'en' });
    expect(screen.getByText('Walking stick… Correct?')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Yes — Correct' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'No — Ask again' })).toBeInTheDocument();
    expect(screen.queryByRole('radiogroup', { name: 'Display language' })).not.toBeInTheDocument();
  });

  it('focuses the full confirm question and not the yes button', () => {
    renderState(confirmState());
    const question = screen.getByText('काठी… बरोबर?');
    expect(question).toHaveFocus();
    expect(question.tagName).toBe('P');
    expect(screen.getByRole('heading', { name: 'काठी' })).not.toHaveFocus();
    expect(screen.getByRole('button', { name: mr['confirm.yes'] })).not.toHaveFocus();
    expect(screen.getByRole('button', { name: mr['confirm.no'] })).toBeEnabled();
    expect(screen.getByRole('button', { name: mr['confirm.unsure'] })).toBeEnabled();
    expect(screen.getByRole('button', { name: mr['confirm.back'] })).toBeEnabled();
    expect(screen.getByRole('button', { name: mr.stop })).toBeEnabled();
  });

  it('invites a mark only when the mic gate is fully ready', () => {
    const voice = buildFlowContext({
      items: [stick],
      responseMode: 'voice',
      cycles: 1,
      itemsPerPage: 4,
      listenMs: 2500,
    });
    const listening = reduce(
      reduce(reduce(initialState, { type: 'START' }, voice), { type: 'CLIP_ENDED' }, voice),
      { type: 'CLIP_ENDED' },
      voice,
    );
    const gate = {
      owned: true,
      epochCurrent: true,
      trackLive: true,
      fresh: true,
      captureFailed: false,
      accepting: true,
    };
    const { unmount } = render(
      <CommunicateView
        state={listening}
        ctx={voice}
        resultLine={mr['result.line']}
        uiLang="mr"
        audioState="idle"
        caption={null}
        micGate={gate}
        liveFrames
        {...actions()}
      />,
    );
    expect(screen.getAllByText(mr['mic.ready']).length).toBeGreaterThan(0);
    unmount();

    const pending = reduce(listening, { type: 'HOLD_PENDING', at: 10 }, voice);
    const held = render(
      <CommunicateView
        state={pending}
        ctx={voice}
        resultLine={mr['result.line']}
        uiLang="mr"
        audioState="idle"
        caption={null}
        micGate={gate}
        liveFrames
        {...actions()}
      />,
    );
    expect(screen.getAllByText(mr['mic.checking']).length).toBeGreaterThan(0);
    expect(screen.queryByText(mr['mic.ready'])).not.toBeInTheDocument();
    held.unmount();

    render(
      <CommunicateView
        state={listening}
        ctx={voice}
        resultLine={mr['result.line']}
        uiLang="mr"
        audioState="playing"
        caption={null}
        micGate={gate}
        playbackTail
        liveFrames
        {...actions()}
      />,
    );
    expect(screen.queryByText(mr['mic.ready'])).not.toBeInTheDocument();
  });

  it('rings तातडीचं on an 800 ms hold and a short tap still selects it', async () => {
    const onCallBell = vi.fn();
    const onSelect = vi.fn();
    const bellCtx = offerBell(ctx);
    const listening = reduce(
      reduce(reduce(initialState, { type: 'START' }, bellCtx), { type: 'CLIP_ENDED' }, bellCtx),
      { type: 'CLIP_ENDED' },
      bellCtx,
    );
    render(
      <CommunicateView
        state={listening}
        ctx={bellCtx}
        resultLine={mr['result.line']}
        uiLang="mr"
        audioState="idle"
        caption={null}
        {...actions({ onCallBell, onSelect })}
      />,
    );
    const bell = screen.getByRole('button', { name: mr['cat.urgent'] });
    const user = userEvent.setup();
    await user.click(bell);
    expect(onCallBell).not.toHaveBeenCalled();
    expect(onSelect).toHaveBeenCalledWith('urgent');

    fireEvent.pointerDown(bell, {
      pointerId: 1,
      pointerType: 'touch',
      isPrimary: true,
      button: 0,
      clientX: 40,
      clientY: 40,
    });
    await new Promise((resolve) => setTimeout(resolve, 900));
    expect(onCallBell).toHaveBeenCalledTimes(1);
    fireEvent.pointerUp(bell, { pointerId: 1, pointerType: 'touch', isPrimary: true });
  });

  it('shows नाही, माहित नाही, मागे जा, and थांबा during read-back, and hides हो', () => {
    const prompt = reduce(initialState, { type: 'START' }, ctx);
    const speaking = reduce(prompt, { type: 'CLIP_ENDED' }, ctx);
    const items = reduce(speaking, { type: 'TOUCH_SELECT', optionId: 'needs' }, ctx);
    const readback = reduce(reduce(items, { type: 'TOUCH_SELECT', optionId: 'stick' }, ctx), { type: 'CLIP_ENDED' }, ctx);
    expect(readback.kind).toBe('readback');
    renderState(readback);
    expect(screen.getByRole('button', { name: mr['confirm.no'] })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: mr['confirm.unsure'] })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: mr['confirm.back'] })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: mr.stop })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: mr['confirm.yes'] })).not.toBeInTheDocument();
  });

  it('shows थांबा in every run state', () => {
    for (const state of states()) {
      const view = renderState(state);
      expect(screen.getByRole('button', { name: mr.stop }), flowStateName(state)).toBeInTheDocument();
      view.unmount();
    }
  });

  it('matches the confirm, scan, paused, and error bars', () => {
    const prompt = reduce(initialState, { type: 'START' }, ctx);
    const speaking = reduce(prompt, { type: 'CLIP_ENDED' }, ctx);
    const items = reduce(speaking, { type: 'TOUCH_SELECT', optionId: 'needs' }, ctx);
    const confirm = reduce(reduce(reduce(items, { type: 'TOUCH_SELECT', optionId: 'stick' }, ctx), { type: 'CLIP_ENDED' }, ctx), {
      type: 'CLIP_ENDED',
    }, ctx);

    const scanView = renderState(speaking);
    expect(screen.getByRole('button', { name: mr['cat.else'] })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: mr['confirm.yes'] })).not.toBeInTheDocument();
    scanView.unmount();

    const confirmView = renderState(confirm);
    expect(screen.getByRole('button', { name: mr['confirm.yes'] })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: mr['confirm.no'] })).toBeInTheDocument();
    expect(screen.getByText(mr['confirm.family'])).toBeInTheDocument();
    confirmView.unmount();

    const pausedView = renderState({ kind: 'paused' });
    expect(screen.getByRole('button', { name: mr['paused.restart'] })).toBeInTheDocument();
    pausedView.unmount();

    renderState({ kind: 'error', reason: 'denied' });
    expect(screen.getByRole('button', { name: mr['touch.switch'] })).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent(mr['err.mic-denied']);
  });

  it('treats Enter as हो only when that button is used', async () => {
    const user = userEvent.setup();
    const onYes = vi.fn();
    const prompt = reduce(initialState, { type: 'START' }, ctx);
    const speaking = reduce(prompt, { type: 'CLIP_ENDED' }, ctx);
    const items = reduce(speaking, { type: 'TOUCH_SELECT', optionId: 'needs' }, ctx);
    const confirm = reduce(
      reduce(reduce(items, { type: 'TOUCH_SELECT', optionId: 'stick' }, ctx), { type: 'CLIP_ENDED' }, ctx),
      { type: 'CLIP_ENDED' },
      ctx,
    );
    renderState(confirm, { onYes });
    await user.keyboard('{Enter}');
    expect(onYes).not.toHaveBeenCalled();
    const yes = screen.getByRole('button', { name: mr['confirm.yes'] });
    yes.focus();
    expect(yes).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(onYes).toHaveBeenCalledOnce();
  });

  it('shows the four voice layers, and caregiver confirm after a हा', () => {
    const voice = buildFlowContext({
      items: [stick],
      responseMode: 'voice',
      cycles: 1,
      itemsPerPage: 4,
      listenMs: 2500,
    });
    const prompt = reduce(initialState, { type: 'START' }, voice);
    const speaking = reduce(prompt, { type: 'CLIP_ENDED' }, voice);
    const listening = reduce(speaking, { type: 'CLIP_ENDED' }, voice);
    const items = reduce(speaking, { type: 'TOUCH_SELECT', optionId: 'needs' }, voice);
    const possible = reduce(items, { type: 'TOUCH_SELECT', optionId: 'stick' }, voice);
    render(
      <CommunicateView
        state={listening}
        ctx={voice}
        resultLine={mr['result.line']}
        uiLang="mr"
        audioState="idle"
        caption={null}
        showLayers
        heard
        meter={{ db: -20, threshold: -45, floor: -60 }}
        {...actions()}
      />,
    );
    expect(screen.getByRole('meter', { name: mr['meter.label'] })).toBeInTheDocument();
    expect(screen.getAllByText(mr['mic.candidate']).length).toBeGreaterThan(0);

    const possibleView = render(
      <CommunicateView
        state={possible}
        ctx={voice}
        resultLine={mr['result.line']}
        uiLang="mr"
        audioState="idle"
        caption={null}
        showLayers
        {...actions()}
      />,
    );
    expect(possibleView.container.querySelector('[data-layer="selection"]')).not.toBeNull();
    possibleView.unmount();

    const caregiver = buildFlowContext({
      items: [stick],
      responseMode: 'voice-caregiver-confirm',
      cycles: 1,
      itemsPerPage: 4,
      listenMs: 2500,
    });
    const heard = reduce(
      reduce(reduce(reduce(reduce(initialState, { type: 'START' }, caregiver), { type: 'CLIP_ENDED' }, caregiver), {
        type: 'TOUCH_SELECT',
        optionId: 'needs',
      }, caregiver), { type: 'TOUCH_SELECT', optionId: 'stick' }, caregiver),
      { type: 'CLIP_ENDED' },
      caregiver,
    );
    const confirm = reduce(reduce(heard, { type: 'CLIP_ENDED' }, caregiver), { type: 'CLIP_ENDED' }, caregiver);
    expect(confirm).toMatchObject({ kind: 'confirm', heardHa: false, ignoredConfirmSounds: 0 });
    const ignored = reduce(confirm, { type: 'SOUND' }, caregiver);
    expect(ignored).toMatchObject({ kind: 'confirm', heardHa: true, ignoredConfirmSounds: 1 });
    render(
      <CommunicateView
        state={ignored}
        ctx={caregiver}
        resultLine={mr['result.line']}
        uiLang="mr"
        audioState="idle"
        caption={null}
        showLayers
        {...actions()}
      />,
    );
    expect(screen.queryByText(/दुसरा हा: नाकारलं/)).not.toBeInTheDocument();
    expect(screen.getAllByText(mr['confirm.family']).length).toBeGreaterThan(0);
    expect(screen.getAllByRole('button', { name: mr.stop }).length).toBeGreaterThan(0);
    expect(screen.getByRole('button', { name: mr['confirm.yes'] })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: mr['confirm.no'] })).toBeInTheDocument();
  });

  it('maps ?testTiming=1 to a 0 ms confirm pointer guard and otherwise 350 ms', () => {
    expect(confirmPointerGuardMs(false)).toBe(350);
    expect(confirmPointerGuardMs(readRunOverride('').testTiming)).toBe(350);
    expect(confirmPointerGuardMs(readRunOverride('?mode=touch').testTiming)).toBe(350);
    expect(confirmPointerGuardMs(true)).toBe(0);
    expect(confirmPointerGuardMs(readRunOverride('?testTiming=1').testTiming)).toBe(0);
    expect(confirmPointerGuardMs(readRunOverride('?testTiming=1&mode=touch').testTiming)).toBe(0);
  });

  it('ignores pointer presses on हो and नाही for 350 ms after confirm, and still accepts the keyboard', async () => {
    let now = 10_000;
    vi.spyOn(performance, 'now').mockImplementation(() => now);
    const user = userEvent.setup({ delay: null });
    const onYes = vi.fn();
    const onNo = vi.fn();
    const view = renderState(confirmState(), { onYes, onNo });

    await user.click(screen.getByRole('button', { name: mr['confirm.no'] }));
    await user.click(screen.getByRole('button', { name: mr['confirm.yes'] }));
    expect(onNo).not.toHaveBeenCalled();
    expect(onYes).not.toHaveBeenCalled();

    const yes = screen.getByRole('button', { name: mr['confirm.yes'] });
    expect(yes).not.toHaveAttribute('disabled');
    yes.focus();
    expect(yes).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(onYes).toHaveBeenCalledOnce();

    now = 10_000 + 349;
    await user.click(screen.getByRole('button', { name: mr['confirm.no'] }));
    expect(onNo).not.toHaveBeenCalled();

    now = 10_000 + 350;
    await user.click(screen.getByRole('button', { name: mr['confirm.no'] }));
    expect(onNo).toHaveBeenCalledOnce();

    now = 20_000;
    view.rerender(
      <CommunicateView
        state={{ kind: 'paused' }}
        ctx={ctx}
        resultLine={mr['result.line']}
        uiLang="mr"
        audioState="idle"
        caption={null}
        {...actions({ onYes, onNo })}
      />,
    );
    view.rerender(
      <CommunicateView
        state={confirmState()}
        ctx={ctx}
        resultLine={mr['result.line']}
        uiLang="mr"
        audioState="idle"
        caption={null}
        {...actions({ onYes, onNo })}
      />,
    );
    await user.click(screen.getByRole('button', { name: mr['confirm.yes'] }));
    expect(onYes).toHaveBeenCalledOnce();
    now = 20_000 + 350;
    await user.click(screen.getByRole('button', { name: mr['confirm.yes'] }));
    expect(onYes).toHaveBeenCalledTimes(2);
  });

  it('keeps upcoming items visual and shows the family banner after हा', () => {
    const specs: Item = { ...stick, id: 'specs', labelMr: 'चष्मा', defaultOrder: 1 };
    const rich = buildFlowContext({
      items: [stick, specs],
      responseMode: 'touch',
      cycles: 1,
      itemsPerPage: 4,
      listenMs: 2500,
    });
    const prompt = reduce(initialState, { type: 'START' }, rich);
    const speaking = reduce(prompt, { type: 'CLIP_ENDED' }, rich);
    const items = reduce(speaking, { type: 'TOUCH_SELECT', optionId: 'needs' }, rich);
    const listening = reduce(items, { type: 'CLIP_ENDED' }, rich);
    const view = render(
      <CommunicateView
        state={listening}
        ctx={rich}
        resultLine={mr['result.line']}
        uiLang="mr"
        audioState="idle"
        caption={null}
        {...actions()}
      />,
    );
    expect(screen.getAllByText('स्पर्श करून निवडा').length).toBeGreaterThan(0);
    expect(screen.getByRole('button', { name: 'काठी' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'चष्मा' })).toBeInTheDocument();
    view.unmount();

    const confirm = reduce(
      reduce(reduce(items, { type: 'TOUCH_SELECT', optionId: 'stick' }, rich), { type: 'CLIP_ENDED' }, rich),
      { type: 'CLIP_ENDED' },
      rich,
    );
    const result = reduce(confirm, { type: 'CONFIRM_YES', source: 'caregiver' }, rich);
    render(
      <CommunicateView
        state={result}
        ctx={rich}
        resultLine={mr['result.line']}
        uiLang="mr"
        audioState="idle"
        caption={null}
        {...actions()}
      />,
    );
    // Touch has no simulated microphone activity or delivery claim.
    expect(screen.queryByText('हा')).not.toBeInTheDocument();
    expect(document.querySelectorAll('.bed-wave i, .mic-meter')).toHaveLength(0);
    expect(screen.getByText(mr['confirm.affirmed'])).toBeInTheDocument();
    expect(screen.getByText(mr['result.line'])).toBeInTheDocument();
  });

  it('shows a stored household result sentence', () => {
    const prompt = reduce(initialState, { type: 'START' }, ctx);
    const speaking = reduce(prompt, { type: 'CLIP_ENDED' }, ctx);
    const items = reduce(speaking, { type: 'TOUCH_SELECT', optionId: 'needs' }, ctx);
    const confirm = reduce(
      reduce(reduce(items, { type: 'TOUCH_SELECT', optionId: 'stick' }, ctx), { type: 'CLIP_ENDED' }, ctx),
      { type: 'CLIP_ENDED' },
      ctx,
    );
    const result = reduce(confirm, { type: 'CONFIRM_YES', source: 'caregiver' }, ctx);
    render(
      <CommunicateView
        state={result}
        ctx={ctx}
        resultLine="आई यांनी हे निवडलं"
        uiLang="mr"
        audioState="idle"
        caption={null}
        {...actions()}
      />,
    );
    expect(screen.getByText('आई यांनी हे निवडलं')).toBeInTheDocument();
  });

  it('accepts a pointer on हो immediately when the confirm guard is 0', async () => {
    const user = userEvent.setup({ delay: null });
    const onYes = vi.fn();
    renderState(confirmState(), { onYes, confirmPointerGuardMs: 0 });
    await user.click(screen.getByRole('button', { name: mr['confirm.yes'] }));
    expect(onYes).toHaveBeenCalledOnce();
  });
});

const yamnetLoadingLine = 'आवाज गाळणी तयार होत आहे… तोपर्यंत स्पर्शाने निवडता येईल';

describe('yamnet loading line', () => {
  it('shows one calm line while the model loads, then hides it when ready or on touch', async () => {
    const user = userEvent.setup({ delay: null });
    const onSelect = vi.fn();
    const prompt = reduce(initialState, { type: 'START' }, ctx);
    const scan = reduce(prompt, { type: 'CLIP_ENDED' }, ctx);
    const voice = { ...ctx, responseMode: 'voice-caregiver-confirm' as const };
    const view = (loading: boolean, mode: typeof voice.responseMode | 'touch') => (
      <CommunicateView
        state={scan}
        ctx={{ ...voice, responseMode: mode }}
        resultLine={mr['result.line']}
        uiLang="mr"
        audioState="idle"
        caption={null}
        yamnetLoading={loading}
        {...actions({ onSelect })}
      />
    );
    const { rerender } = render(view(true, 'voice-caregiver-confirm'));
    const line = screen.getByRole('status');
    expect(line).toHaveTextContent(yamnetLoadingLine);
    expect(line).toHaveAttribute('aria-live', 'polite');
    await user.click(screen.getByRole('button', { name: mr['domain.people'] }));
    expect(onSelect).toHaveBeenCalledWith('person');

    rerender(view(false, 'voice-caregiver-confirm'));
    expect(screen.queryByText(yamnetLoadingLine)).not.toBeInTheDocument();

    rerender(view(true, 'touch'));
    expect(screen.queryByText(yamnetLoadingLine)).not.toBeInTheDocument();
  });
});

describe('degraded voice notice', () => {
  it('shows the filter banner while voice is faulted and hides it once touch is the mode', () => {
    const prompt = reduce(initialState, { type: 'START' }, ctx);
    const scan = reduce(prompt, { type: 'CLIP_ENDED' }, ctx);
    const { rerender } = render(
      <CommunicateView
        state={scan}
        ctx={{ ...ctx, responseMode: 'voice-caregiver-confirm' }}
        resultLine={mr['result.line']}
        uiLang="mr"
        audioState="idle"
        caption={null}
        showLayers
        filterUnavailable
        {...actions()}
      />,
    );
    expect(document.querySelector('[data-filter="shown"]')).toHaveTextContent(mr['filter.unavailable']);
    expect(document.querySelector('[data-filter="shown"]')).not.toBeNull();
    rerender(
      <CommunicateView
        state={scan}
        ctx={{ ...ctx, responseMode: 'touch' }}
        resultLine={mr['result.line']}
        uiLang="mr"
        audioState="idle"
        caption={null}
        filterUnavailable={false}
        {...actions()}
      />,
    );
    expect(screen.queryByText(mr['filter.unavailable'])).not.toBeInTheDocument();
    expect(document.querySelector('[data-filter="shown"]')).toBeNull();
  });
});

describe('audio failure and stalled microphone controls', () => {
  it('shows the Marathi error, retry, assisted touch, and stop when read-back audio fails', () => {
    const prompt = reduce(initialState, { type: 'START' }, ctx);
    const speaking = reduce(prompt, { type: 'CLIP_ENDED' }, ctx);
    const items = reduce(speaking, { type: 'TOUCH_SELECT', optionId: 'needs' }, ctx);
    const readback = reduce(reduce(items, { type: 'TOUCH_SELECT', optionId: 'stick' }, ctx), { type: 'CLIP_ENDED' }, ctx);
    const failed = reduce(readback, { type: 'AUDIO_ERROR', reason: 'fetch 503' }, ctx);
    render(
      <CommunicateView
        state={failed}
        ctx={ctx}
        resultLine={mr['result.line']}
        uiLang="mr"
        audioState="idle"
        caption={mr['err.audio']}
        {...actions({ onRetry: () => undefined })}
      />,
    );
    expect(screen.getByText(mr['err.audio'])).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'काठी' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: mr['err.audio.retry'] })).toBeEnabled();
    expect(screen.getByRole('button', { name: mr['err.audio.touch'] })).toBeEnabled();
    expect(screen.getByRole('button', { name: mr.stop })).toBeEnabled();
    expect(screen.queryByRole('button', { name: mr['confirm.yes'] })).not.toBeInTheDocument();
  });

  it('shows assisted touch and stop when the microphone track is not live, and hides ready', () => {
    const voice = buildFlowContext({
      items: [stick],
      responseMode: 'voice',
      cycles: 1,
      itemsPerPage: 4,
      listenMs: 2500,
    });
    const listening = reduce(
      reduce(reduce(initialState, { type: 'START' }, voice), { type: 'CLIP_ENDED' }, voice),
      { type: 'CLIP_ENDED' },
      voice,
    );
    render(
      <CommunicateView
        state={listening}
        ctx={voice}
        resultLine={mr['result.line']}
        uiLang="mr"
        audioState="idle"
        caption={null}
        liveFrames={false}
        micGate={{
          owned: true,
          epochCurrent: true,
          trackLive: false,
          fresh: false,
          captureFailed: false,
          accepting: false,
        }}
        {...actions()}
      />,
    );
    expect(screen.queryByText(mr['mic.ready'])).not.toBeInTheDocument();
    expect(screen.getAllByText(mr['mic.stale']).length).toBeGreaterThan(0);
    expect(screen.getByRole('button', { name: mr['err.audio.touch'] })).toBeEnabled();
    expect(screen.getByRole('button', { name: mr.stop })).toBeEnabled();
    expect(screen.getByRole('button', { name: mr['domain.people'] })).toBeEnabled();
  });
});

describe('Communicate landmarks', () => {
  it('renders one main landmark and exactly one h1 in every run state', () => {
    for (const state of states()) {
      const view = renderState(state);
      expect(screen.getAllByRole('main'), flowStateName(state)).toHaveLength(1);
      expect(screen.getAllByRole('heading', { level: 1 }), flowStateName(state)).toHaveLength(1);
      view.unmount();
    }
  });
});
