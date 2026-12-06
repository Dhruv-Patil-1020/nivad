import { mr } from '../strings.mr';
import type { ResponseMode } from '../types';
import type { FlowContext, FlowState, MicErrorReason, Option } from './events';
import { pageOptions } from './options';

export type IndicatorName =
  | 'speaking'
  | 'listening'
  | 'noisy'
  | 'possible'
  | 'readback'
  | 'confirm'
  | 'heard'
  | 'confirmed';

export type ControlFlags = {
  stop: boolean;
  somethingElse: boolean;
  yes: boolean;
  no: boolean;
  unsure: boolean;
  back: boolean;
  restart: boolean;
  askAgain: boolean;
  done: boolean;
  useTouch: boolean;
  indicator: IndicatorName | null;
};

const noControls: ControlFlags = {
  stop: false,
  somethingElse: false,
  yes: false,
  no: false,
  unsure: false,
  back: false,
  restart: false,
  askAgain: false,
  done: false,
  useTouch: false,
  indicator: null,
};

export function flowStateName(state: FlowState): string {
  if (state.kind === 'scan') return `scan.${state.phase}`;
  return state.kind;
}

export function readbackLine(label: string): string {
  return `${label}… ${mr['confirm.right']}`;
}

export function currentOption(state: FlowState, ctx: FlowContext): Option | null {
  if (state.kind === 'scan') {
    return pageOptions(ctx, state.level, state.categoryIndex, state.page)[state.index] ?? null;
  }
  if (
    state.kind === 'possible' ||
    state.kind === 'readback' ||
    state.kind === 'confirm' ||
    state.kind === 'result'
  ) {
    return state.option;
  }
  return null;
}

export function progress(state: FlowState, ctx: FlowContext): { index: number; total: number } | null {
  if (state.kind === 'scan') {
    const total = pageOptions(ctx, state.level, state.categoryIndex, state.page).length;
    return { index: state.index + 1, total };
  }
  if (state.kind === 'possible' || state.kind === 'readback' || state.kind === 'confirm') {
    const total = pageOptions(ctx, 'item', state.categoryIndex, state.page).length;
    return { index: state.index + 1, total };
  }
  return null;
}

export function levelLabel(state: FlowState, ctx: FlowContext): string {
  if (state.kind === 'scan' && state.level === 'item') {
    return ctx.categories[state.categoryIndex]?.option.labelMr ?? mr['prompt.what'];
  }
  if (state.kind === 'possible' || state.kind === 'readback' || state.kind === 'confirm') {
    return ctx.categories[state.categoryIndex]?.option.labelMr ?? state.option.labelMr;
  }
  if (state.kind === 'result') {
    return (
      ctx.categories.find((category) => category.option.categoryId === state.categoryId)?.option.labelMr ??
      state.option.labelMr
    );
  }
  return mr['prompt.what'];
}

export function confirmHint(heardHa: boolean, mode: ResponseMode): string {
  if (heardHa) return mr['confirm.heard-ha'];
  if (mode === 'voice' || mode === 'voice-caregiver-confirm') return mr['confirm.say-or-press'];
  return mr['confirm.choose'];
}

export function errorSentence(reason: MicErrorReason): string {
  if (reason === 'denied') return mr['err.mic-denied'];
  if (reason === 'missing') return mr['err.mic-missing'];
  return mr['err.mic-busy'];
}

export function controlsFor(state: FlowState, ctx?: { badDayMode?: boolean }): ControlFlags {
  switch (state.kind) {
    case 'prompt':
      return { ...noControls, stop: true, indicator: 'speaking' };
    case 'scan':
      return {
        ...noControls,
        stop: true,
        somethingElse: ctx?.badDayMode !== true,
        back: state.level === 'item',
        indicator: state.phase === 'listening' && state.noiseNotice ? 'noisy' : state.phase === 'listening' ? 'listening' : 'speaking',
      };
    case 'possible':
      return { ...noControls, stop: true, indicator: 'possible' };
    case 'readback':
      return { ...noControls, stop: true, no: true, unsure: true, back: true, yes: false, indicator: 'readback' };
    case 'confirm':
      return {
        ...noControls,
        stop: true,
        yes: true,
        no: true,
        unsure: true,
        back: true,
        indicator: state.heardHa ? 'heard' : 'confirm',
      };
    case 'callBell':
      return { ...noControls, stop: true, indicator: 'confirm' };
    case 'somethingElse':
      return { ...noControls, stop: true };
    case 'paused':
      return { ...noControls, stop: true, restart: true };
    case 'error':
      return { ...noControls, stop: true, useTouch: true };
    case 'result':
      return { ...noControls, stop: true, askAgain: true, done: true, indicator: 'confirmed' };
    default:
      return noControls;
  }
}

export function announcementFor(
  state: FlowState,
  ctx: FlowContext,
  resultLine: string,
): { text: string; politeness: 'polite' | 'assertive' } {
  switch (state.kind) {
    case 'prompt':
      return { text: ctx.promptLabel, politeness: 'polite' };
    case 'scan': {
      const label = currentOption(state, ctx)?.labelMr ?? '';
      const text = state.notice ? `${mr['ok.next']} ${label}` : label;
      return { text, politeness: 'polite' };
    }
    case 'possible':
      return { text: `${mr.this} ${state.option.labelMr}`, politeness: 'polite' };
    case 'readback':
      return { text: readbackLine(state.option.labelMr), politeness: 'polite' };
    case 'confirm':
      return {
        text: `${readbackLine(state.option.labelMr)} ${confirmHint(state.heardHa, ctx.responseMode)}`,
        politeness: 'assertive',
      };
    case 'result':
      return { text: `${state.option.labelMr}. ${resultLine}`, politeness: 'assertive' };
    case 'somethingElse':
      return { text: mr['cat.else'], politeness: 'polite' };
    case 'paused':
      return { text: state.reason === 'silent' ? mr['paused.silent'] : mr['paused.ask'], politeness: 'polite' };
    case 'callBell':
      return { text: mr['cat.urgent'], politeness: 'assertive' };
    case 'error':
      return { text: errorSentence(state.reason), politeness: 'assertive' };
    case 'stopped':
      return { text: mr.stop, politeness: 'assertive' };
    default:
      return { text: '', politeness: 'polite' };
  }
}

/** Enter confirms हो only when that button itself is focused. Space or Enter while scanning selects the highlighted option. */
export function keyAction(
  key: string,
  state: FlowState,
  inField: boolean,
  onOtherButton: boolean,
): 'stop' | 'select' | 'ignore' {
  if (key === 'Escape') return 'stop';
  if (inField) return 'ignore';
  if (state.kind !== 'scan') return 'ignore';
  if (onOtherButton) return 'ignore';
  if (key === 'Enter' || key === ' ') return 'select';
  return 'ignore';
}
