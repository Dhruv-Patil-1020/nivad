import { optionLabel, t } from '../i18n';
import type { ResponseMode, UiLang } from '../types';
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
  retry: boolean;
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
  retry: false,
  indicator: null,
};

export function flowStateName(state: FlowState): string {
  if (state.kind === 'scan') return `scan.${state.phase}`;
  return state.kind;
}

export function readbackLine(label: string, lang: UiLang = 'mr'): string {
  return `${label}… ${t('confirm.right', lang)}`;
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

export function levelLabel(state: FlowState, ctx: FlowContext, lang: UiLang = 'mr'): string {
  if (state.kind === 'categoryExhausted' || (state.kind === 'scan' && state.level === 'item')) {
    const opt = ctx.categories[state.categoryIndex]?.option;
    return opt ? optionLabel(opt, lang) : t('prompt.what', lang);
  }
  if (state.kind === 'possible' || state.kind === 'readback' || state.kind === 'confirm') {
    const opt = ctx.categories[state.categoryIndex]?.option;
    return opt ? optionLabel(opt, lang) : optionLabel(state.option, lang);
  }
  if (state.kind === 'result') {
    const opt = ctx.categories.find((category) => category.option.categoryId === state.categoryId)?.option;
    return opt ? optionLabel(opt, lang) : optionLabel(state.option, lang);
  }
  return t('prompt.what', lang);
}

export function confirmHint(_heardHa: boolean, _mode: ResponseMode, lang: UiLang = 'mr'): string {
  return t('confirm.family', lang);
}

export function errorSentence(reason: MicErrorReason, lang: UiLang = 'mr'): string {
  if (reason === 'denied') return t('err.mic-denied', lang);
  if (reason === 'missing') return t('err.mic-missing', lang);
  return t('err.mic-busy', lang);
}

export function controlsFor(state: FlowState, ctx?: { badDayMode?: boolean }): ControlFlags {
  switch (state.kind) {
    case 'prompt':
      return {
        ...noControls,
        stop: true,
        retry: state.audioFailed,
        useTouch: state.audioFailed,
        indicator: 'speaking',
      };
    case 'scan':
      return {
        ...noControls,
        stop: true,
        somethingElse: ctx?.badDayMode !== true && !state.audioFailed,
        back: state.level === 'item',
        useTouch: state.audioFailed,
        retry: state.audioFailed,
        indicator: state.phase === 'listening' && state.noiseNotice ? 'noisy' : state.phase === 'listening' ? 'listening' : 'speaking',
      };
    case 'possible':
      return { ...noControls, stop: true, indicator: 'possible' };
    case 'readback':
      return {
        ...noControls,
        stop: true,
        no: !state.audioFailed,
        unsure: !state.audioFailed,
        back: !state.audioFailed,
        yes: false,
        retry: state.audioFailed,
        useTouch: state.audioFailed,
        indicator: 'readback',
      };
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
    case 'categoryExhausted':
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
  lang: UiLang = 'mr',
): { text: string; politeness: 'polite' | 'assertive' } {
  switch (state.kind) {
    case 'prompt':
      return { text: lang === 'en' ? (ctx.promptLabelEn ?? t('prompt.what', 'en')) : ctx.promptLabel, politeness: 'polite' };
    case 'scan': {
      const current = currentOption(state, ctx);
      const label = current ? optionLabel(current, lang) : '';
      const text = state.notice ? `${t('ok.next', lang)} ${label}` : label;
      return { text, politeness: 'polite' };
    }
    case 'possible':
      return { text: `${t('this', lang)} ${optionLabel(state.option, lang)}`, politeness: 'polite' };
    case 'readback':
      return { text: readbackLine(optionLabel(state.option, lang), lang), politeness: 'polite' };
    case 'confirm':
      return {
        text: `${readbackLine(optionLabel(state.option, lang), lang)} ${confirmHint(state.heardHa, ctx.responseMode, lang)}`,
        politeness: 'assertive',
      };
    case 'result':
      return { text: `${optionLabel(state.option, lang)}. ${resultLine}`, politeness: 'assertive' };
    case 'somethingElse':
      return { text: t('cat.else', lang), politeness: 'polite' };
    case 'categoryExhausted':
      return { text: t('exhausted.heading', lang), politeness: 'polite' };
    case 'paused':
      return { text: state.reason === 'silent' ? t('paused.silent', lang) : t('paused.ask', lang), politeness: 'polite' };
    case 'callBell':
      return { text: t('cat.urgent', lang), politeness: 'assertive' };
    case 'error':
      return { text: errorSentence(state.reason, lang), politeness: 'assertive' };
    case 'stopped':
      return { text: t('stop', lang), politeness: 'assertive' };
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
