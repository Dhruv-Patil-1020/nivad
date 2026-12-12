import { clampCycles } from '../cycles';
import type { CategoryId, SelectionMethod } from '../types';
import { listenWindowId, MAX_PENDING_DECISION_MS, pendingDeadlineAt, pendingSoundEligible } from './vocalGate';
import type { MarathiKey } from '../strings.mr';
import { mr } from '../strings.mr';
import type {
  Effect,
  Event,
  FlowContext,
  FlowState,
  Option,
  PendingLog,
  ScanState,
} from './events';
import { pageOptions } from './options';

export const initialState: FlowState = { kind: 'idle' };

const POSSIBLE_DWELL_MS = 600;

type Place = {
  categoryIndex: number;
  page: number;
  index: number;
  cycle: number;
  sustainedCount: number;
  suggestTouch: boolean;
};

function flagsOf(state: FlowState): { sustainedCount: number; suggestTouch: boolean } {
  if (
    state.kind === 'scan' ||
    state.kind === 'possible' ||
    state.kind === 'readback' ||
    state.kind === 'confirm'
  ) {
    return { sustainedCount: state.sustainedCount, suggestTouch: state.suggestTouch };
  }
  return { sustainedCount: 0, suggestTouch: false };
}

function categoryStart(): ScanState {
  return {
    kind: 'scan',
    level: 'category',
    categoryIndex: 0,
    page: 0,
    index: 0,
    cycle: 1,
    phase: 'speaking',
    sustainedCount: 0,
    suggestTouch: false,
    noiseNotice: false,
    audioFailed: false,
    consecutiveSilentCycles: 0,
    cycleSilent: true,
  };
}

function backToCategories(flags: { sustainedCount: number; suggestTouch: boolean }): ScanState {
  return {
    ...categoryStart(),
    sustainedCount: flags.sustainedCount,
    suggestTouch: flags.suggestTouch,
  };
}

function itemStart(
  categoryIndex: number,
  page: number,
  flags: { sustainedCount: number; suggestTouch: boolean },
): ScanState {
  return {
    kind: 'scan',
    level: 'item',
    categoryIndex,
    page,
    index: 0,
    cycle: 1,
    phase: 'speaking',
    sustainedCount: flags.sustainedCount,
    suggestTouch: flags.suggestTouch,
    noiseNotice: false,
    audioFailed: false,
    consecutiveSilentCycles: 0,
    cycleSilent: true,
  };
}

function speakingAt(
  state: ScanState,
  patch: Partial<Pick<ScanState, 'index' | 'cycle' | 'page' | 'level' | 'categoryIndex'>>,
  extra?: { pendingLog?: PendingLog; notice?: ScanState['notice'] },
): ScanState {
  return {
    kind: 'scan',
    level: patch.level ?? state.level,
    categoryIndex: patch.categoryIndex ?? state.categoryIndex,
    page: patch.page ?? state.page,
    index: patch.index ?? state.index,
    cycle: patch.cycle ?? state.cycle,
    phase: 'speaking',
    sustainedCount: state.sustainedCount,
    suggestTouch: state.suggestTouch,
    noiseNotice: false,
    audioFailed: false,
    consecutiveSilentCycles: state.consecutiveSilentCycles,
    cycleSilent: state.cycleSilent,
    pendingLog: extra?.pendingLog,
    notice: extra?.notice,
    pendingDecision: false,
    boundaryMisses: state.boundaryMisses ?? 0,
    expiredPendingDecisions: state.expiredPendingDecisions ?? 0,
  };
}

function advance(
  state: ScanState,
  ctx: FlowContext,
  extra?: { pendingLog?: PendingLog; notice?: ScanState['notice'] },
): FlowState {
  const options = pageOptions(ctx, state.level, state.categoryIndex, state.page);
  if (state.index + 1 < options.length) {
    return speakingAt(state, { index: state.index + 1 }, extra);
  }
  const itemPages = state.level === 'item' ? ctx.categories[state.categoryIndex]?.pages : undefined;
  if (itemPages && state.page + 1 < itemPages.length) {
    return speakingAt(state, { page: state.page + 1, index: 0 }, extra);
  }
  const nextCount = state.cycleSilent ? state.consecutiveSilentCycles + 1 : 0;
  const passLimit = clampCycles(itemPages ? ctx.maxSilentPasses : ctx.cycles);
  if (state.cycleSilent && nextCount >= passLimit) {
    if (itemPages) return { kind: 'categoryExhausted', categoryIndex: state.categoryIndex };
    return extra?.pendingLog
      ? { kind: 'paused', pendingLog: extra.pendingLog, reason: 'silent' }
      : { kind: 'paused', reason: 'silent' };
  }
  return speakingAt(
    { ...state, consecutiveSilentCycles: nextCount, cycleSilent: true },
    { page: 0, index: 0, cycle: state.cycle + 1 },
    extra,
  );
}

function nextItemPage(state: Place & { categoryIndex: number }, ctx: FlowContext): FlowState {
  const category = ctx.categories[state.categoryIndex];
  const pages = category?.pages ?? [];
  if (state.page + 1 < pages.length) {
    return { ...itemStart(state.categoryIndex, state.page + 1, state), cycleSilent: false };
  }
  return { kind: 'somethingElse', categoryId: category?.option.categoryId ?? null };
}

function choose(state: ScanState, option: Option, source: SelectionMethod, ctx: FlowContext): FlowState {
  if (option.kind === 'notice') {
    return { ...state, consecutiveSilentCycles: 0, cycleSilent: false };
  }
  if (option.kind === 'else') {
    if (state.level === 'category') return { kind: 'somethingElse', categoryId: null };
    return nextItemPage(state, ctx);
  }
  if (option.kind === 'back') return backToCategories(state);
  if (option.kind === 'category') {
    const categoryIndex = ctx.categories.findIndex((category) => category.option.id === option.id);
    if (categoryIndex < 0) return state;
    return itemStart(categoryIndex, 0, state);
  }
  const options = pageOptions(ctx, state.level, state.categoryIndex, state.page);
  const index = options.findIndex((candidate) => candidate.id === option.id);
  return {
    kind: 'possible',
    option,
    source,
    categoryIndex: state.categoryIndex,
    page: state.page,
    index: index >= 0 ? index : state.index,
    cycle: state.cycle,
    sustainedCount: state.sustainedCount,
    suggestTouch: state.suggestTouch,
  };
}

function findItem(ctx: FlowContext, itemId: string): { option: Option; categoryIndex: number; page: number; index: number } | null {
  for (let categoryIndex = 0; categoryIndex < ctx.categories.length; categoryIndex += 1) {
    const category = ctx.categories[categoryIndex];
    if (!category) continue;
    for (let page = 0; page < category.pages.length; page += 1) {
      const options = category.pages[page] ?? [];
      const index = options.findIndex((option) => option.kind === 'item' && option.id === itemId);
      const option = options[index];
      if (option) return { option, categoryIndex, page, index };
    }
  }
  return null;
}

function toReadback(state: Extract<FlowState, { kind: 'possible' }>): FlowState {
  return {
    kind: 'readback',
    option: state.option,
    source: state.source,
    categoryIndex: state.categoryIndex,
    page: state.page,
    index: state.index,
    cycle: state.cycle,
    sustainedCount: state.sustainedCount,
    suggestTouch: state.suggestTouch,
    audioFailed: false,
  };
}

function toConfirm(state: Extract<FlowState, { kind: 'readback' }>): FlowState {
  return {
    kind: 'confirm',
    option: state.option,
    source: state.source,
    categoryIndex: state.categoryIndex,
    page: state.page,
    index: state.index,
    cycle: state.cycle,
    sustainedCount: state.sustainedCount,
    suggestTouch: state.suggestTouch,
    heardHa: false,
    ignoredConfirmSounds: 0,
  };
}

function categoryIdOf(option: Option): CategoryId {
  return option.categoryId ?? 'needs';
}

function toCallBell(state: Extract<FlowState, { kind: 'confirm' }>): FlowState {
  return {
    kind: 'callBell',
    method: 'caregiver',
    level: 'category',
    categoryIndex: state.categoryIndex,
    page: state.page,
    index: state.index,
    cycle: state.cycle,
    noiseNotice: false,
    pendingLog: {
      itemId: 'urgent',
      categoryId: 'urgent',
      outcome: 'call-bell',
      method: 'caregiver',
    },
  };
}

function toResult(state: Extract<FlowState, { kind: 'confirm' }>, method: SelectionMethod): FlowState {
  const recorded: SelectionMethod = state.source === 'partner' ? 'partner' : method;
  const categoryId = categoryIdOf(state.option);
  return {
    kind: 'result',
    option: state.option,
    source: recorded,
    candidateSource: state.source,
    categoryId,
    resultClipKey: 'result.line',
    play: 'item',
    audioFailed: false,
    pendingLog: {
      itemId: state.option.itemId ?? state.option.id,
      categoryId,
      outcome: 'confirmed',
      method: recorded,
    },
  };
}

function leaveCandidate(
  state: {
    option: Option;
    categoryIndex: number;
    page: number;
    index: number;
    cycle: number;
    sustainedCount: number;
    suggestTouch: boolean;
  },
  ctx: FlowContext,
  outcome: 'rejected' | 'unconfirmed-timeout' | 'unsure',
  method: SelectionMethod,
): FlowState {
  const scan: ScanState = {
    kind: 'scan',
    level: ctx.badDayMode ? 'category' : 'item',
    categoryIndex: state.categoryIndex,
    page: state.page,
    index: state.index,
    cycle: state.cycle,
    phase: 'listening',
    sustainedCount: state.sustainedCount,
    suggestTouch: state.suggestTouch,
    noiseNotice: false,
    audioFailed: false,
    consecutiveSilentCycles: 0,
    cycleSilent: false,
  };
  return advance(scan, ctx, {
    pendingLog: {
      itemId: state.option.itemId ?? state.option.id,
      categoryId: categoryIdOf(state.option),
      outcome,
      method,
    },
    notice: outcome === 'rejected' ? 'rejected' : outcome === 'unconfirmed-timeout' ? 'timeout' : undefined,
  });
}

function resumeScan(state: Extract<FlowState, { kind: 'callBell' }>): ScanState {
  return {
    kind: 'scan',
    level: state.level,
    categoryIndex: state.categoryIndex,
    page: state.page,
    index: state.index,
    cycle: state.cycle,
    phase: 'listening',
    sustainedCount: 0,
    suggestTouch: false,
    noiseNotice: false,
    audioFailed: false,
    consecutiveSilentCycles: 0,
    cycleSilent: true,
  };
}

function voiceMode(ctx: FlowContext): boolean {
  return ctx.responseMode === 'voice' || ctx.responseMode === 'voice-caregiver-confirm';
}

function partnerMode(ctx: FlowContext): boolean {
  return ctx.responseMode === 'partner';
}

function advancePartner(state: ScanState, ctx: FlowContext, direction: 1 | -1): FlowState {
  const pages = state.level === 'item' ? (ctx.categories[state.categoryIndex]?.pages ?? []) : [];
  const slots: { page: number; index: number }[] = [];
  if (state.level === 'item' && pages.length > 1) {
    pages.forEach((options, page) => {
      options.forEach((_, index) => {
        slots.push({ page, index });
      });
    });
  }
  if (slots.length > 1) {
    const at = slots.findIndex((slot) => slot.page === state.page && slot.index === state.index);
    const wrapped = at < 0
      ? direction === 1 ? 0 : slots.length - 1
      : (() => {
          const next = at + direction;
          return next >= slots.length ? 0 : next < 0 ? slots.length - 1 : next;
        })();
    const slot = slots[wrapped]!;
    return speakingAt(state, {
      page: slot.page,
      index: slot.index,
      cycle: at >= 0 && wrapped === 0 && direction === 1 ? state.cycle + 1 : state.cycle,
    });
  }
  const options = pageOptions(ctx, state.level, state.categoryIndex, state.page);
  if (options.length === 0) return state;
  const next = state.index + direction;
  const index = next >= options.length ? 0 : next < 0 ? options.length - 1 : next;
  return speakingAt(state, {
    index,
    cycle: index === 0 && direction === 1 ? state.cycle + 1 : state.cycle,
  });
}

type Spoken = { clip: FlowContext['promptClip']; labelMr: string };

function hasSpokenClip(clip: { recording?: Blob; seedClipKey?: string } | undefined): boolean {
  if (!clip) return false;
  if (clip.recording && clip.recording.size > 0) return true;
  return Boolean(clip.seedClipKey);
}

function spoken(state: FlowState, ctx: FlowContext): Spoken | null {
  if (state.kind === 'prompt') return { clip: ctx.promptClip, labelMr: ctx.promptLabel };
  if (state.kind === 'scan' && state.phase === 'speaking') {
    const option = pageOptions(ctx, state.level, state.categoryIndex, state.page)[state.index];
    if (!option || !hasSpokenClip(option.clip)) return null;
    return { clip: option.clip, labelMr: option.labelMr };
  }
  if (state.kind === 'readback') {
    if (!hasSpokenClip(state.option.clip)) return null;
    return { clip: state.option.clip, labelMr: `${state.option.labelMr}… ${mr['confirm.right']}` };
  }
  if (state.kind === 'result' && (state.play === 'item' || state.play === 'category')) {
    if (!hasSpokenClip(state.option.clip)) return null;
  }
  if (state.kind === 'result' && state.play === 'item') {
    return { clip: state.option.clip, labelMr: state.option.labelMr };
  }
  if (state.kind === 'result' && state.play === 'category') {
    return { clip: { seedClipKey: state.resultClipKey }, labelMr: mr[state.resultClipKey] };
  }
  return null;
}

function audioFailed(state: FlowState): boolean {
  return 'audioFailed' in state && state.audioFailed;
}

export function reduce(state: FlowState, event: Event, ctx: FlowContext): FlowState {
  if (event.type === 'STOP') return { kind: 'stopped' };
  if (state.kind === 'categoryExhausted') {
    if (event.type === 'REPLAY_CATEGORY') return itemStart(state.categoryIndex, 0, flagsOf(state));
    if (event.type === 'BACK') return categoryStart();
    if (event.type === 'OPEN_TODAY_DRAWER') return { kind: 'todayDrawer' };
    return state;
  }
  if (state.kind === 'todayDrawer') return state;
  if (event.type === 'MIC_ERROR') return { kind: 'error', reason: event.reason };

  if (event.type === 'START') {
    if (state.kind !== 'idle' && state.kind !== 'stopped') return state;
    return event.startCategoryId
      ? { kind: 'prompt', audioFailed: false, startCategoryId: event.startCategoryId }
      : { kind: 'prompt', audioFailed: false };
  }

  if (event.type === 'OPEN_CATEGORY') {
    if (state.kind !== 'prompt' && state.kind !== 'idle') return state;
    if (event.categoryId === 'urgent') {
      const index = pageOptions(ctx, 'category', 0, 0).findIndex((option) => option.kind === 'call-bell');
      return { ...categoryStart(), index: Math.max(0, index) };
    }
    if (ctx.badDayMode) {
      const index = pageOptions(ctx, 'category', 0, 0).findIndex(
        (option) => option.kind !== 'call-bell' && option.categoryId === event.categoryId,
      );
      return index >= 0 ? { ...categoryStart(), index } : categoryStart();
    }
    const requested = event.categoryId === 'heard' ? 'today' : event.categoryId;
    const categoryIndex = ctx.categories.findIndex((category) => category.option.categoryId === requested);
    if (categoryIndex < 0) return state;
    return itemStart(categoryIndex, 0, { sustainedCount: 0, suggestTouch: false });
  }

  if (event.type === 'RESTART') {
    if (state.kind === 'idle' || state.kind === 'stopped') return state;
    return { kind: 'prompt', audioFailed: false };
  }

  if (event.type === 'AUDIO_ERROR') {
    if (state.kind === 'prompt') return { ...state, audioFailed: true };
    if (state.kind === 'scan' && state.phase === 'speaking') return { ...state, audioFailed: true };
    if (state.kind === 'readback') return { ...state, audioFailed: true };
    if (state.kind === 'result' && state.play !== 'done') return { ...state, audioFailed: true };
    return state;
  }

  if (event.type === 'CAREGIVER_GUESS') {
    if (state.kind === 'stopped') return state;
    const found = findItem(ctx, event.itemId);
    if (!found) return state;
    const flags = flagsOf(state);
    return {
      kind: 'possible',
      option: found.option,
      source: 'caregiver',
      categoryIndex: found.categoryIndex,
      page: found.page,
      index: found.index,
      cycle: 1,
      sustainedCount: flags.sustainedCount,
      suggestTouch: flags.suggestTouch,
    };
  }

  if (event.type === 'CLIP_ENDED') {
    if (audioFailed(state)) return state;
    if (state.kind === 'prompt') {
      if (state.startCategoryId && !ctx.badDayMode) {
        if (state.startCategoryId === 'urgent') return categoryStart();
        const categoryIndex = ctx.categories.findIndex(
          (category) => category.option.categoryId === state.startCategoryId,
        );
        if (categoryIndex >= 0) return itemStart(categoryIndex, 0, { sustainedCount: 0, suggestTouch: false });
      }
      return categoryStart();
    }
    if (state.kind === 'scan' && state.phase === 'speaking') {
      return { ...state, phase: 'listening', audioFailed: false, pendingLog: undefined, notice: undefined, pendingDecision: false };
    }
    if (state.kind === 'possible') return toReadback(state);
    if (state.kind === 'readback') return toConfirm(state);
    if (state.kind === 'result' && state.play === 'item') {
      return { ...state, play: 'category', audioFailed: false, pendingLog: undefined };
    }
    if (state.kind === 'result' && state.play === 'category') {
      return { ...state, play: 'done', audioFailed: false };
    }
    return state;
  }

  if (event.type === 'LISTEN_TIMEOUT') {
    if (partnerMode(ctx)) return state;
    if (state.kind === 'scan' && state.phase === 'listening') return advance(state, ctx);
    return state;
  }

  if (event.type === 'HOLD_PENDING') {
    if (partnerMode(ctx)) return state;
    if (state.kind === 'scan' && state.phase === 'listening' && !state.pendingDecision && !state.audioFailed) {
      const at = event.at ?? 0;
      return {
        ...state,
        pendingDecision: true,
        pendingStartedAt: at,
        pendingDeadlineAt: pendingDeadlineAt(at),
      };
    }
    return state;
  }

  if (event.type === 'PENDING_EXPIRED') {
    if (partnerMode(ctx)) return state;
    if (state.kind === 'scan' && state.phase === 'listening' && state.pendingDecision) {
      if (
        state.pendingDeadlineAt !== undefined &&
        event.at !== undefined &&
        event.at <= state.pendingDeadlineAt
      ) {
        return state;
      }
      return advance(
        {
          ...state,
          pendingDecision: false,
          pendingStartedAt: undefined,
          pendingDeadlineAt: undefined,
          expiredPendingDecisions: (state.expiredPendingDecisions ?? 0) + 1,
        },
        ctx,
      );
    }
    return state;
  }

  if (event.type === 'ASSIST_TOUCH') {
    if (state.kind === 'prompt' && state.audioFailed) {
      return { ...categoryStart(), phase: 'listening' };
    }
    if (state.kind === 'scan' && state.audioFailed) {
      return {
        ...state,
        phase: 'listening',
        audioFailed: false,
        pendingDecision: false,
        pendingStartedAt: undefined,
        pendingDeadlineAt: undefined,
      };
    }
    if (state.kind === 'readback' && state.audioFailed) return toConfirm({ ...state, audioFailed: false });
    return state;
  }

  if (event.type === 'RETRY_CLIP') {
    if (state.kind === 'prompt' && state.audioFailed) return { ...state, audioFailed: false };
    if (state.kind === 'scan' && state.phase === 'speaking' && state.audioFailed) return { ...state, audioFailed: false };
    if (state.kind === 'readback' && state.audioFailed) return { ...state, audioFailed: false };
    if (state.kind === 'result' && state.audioFailed) return { ...state, audioFailed: false };
    return state;
  }

  if (event.type === 'SOUND') {
    if (partnerMode(ctx)) return state;
    if (state.kind === 'scan' && state.phase === 'listening') {
      const option = pageOptions(ctx, state.level, state.categoryIndex, state.page)[state.index];
      if (!option || state.audioFailed) return state;
      if (!pendingSoundEligible(Boolean(state.pendingDecision), state.pendingDeadlineAt, event.at)) return state;
      if (event.windowId && event.windowId !== listenWindowId(state)) return state;
      if (event.optionId && event.optionId !== option.id) return state;
      return choose(state, option, 'voice', ctx);
    }
    if (state.kind === 'confirm') {
      return { ...state, heardHa: true, ignoredConfirmSounds: state.ignoredConfirmSounds + 1 };
    }
    return state;
  }

  if (event.type === 'PARTNER_NEXT' || event.type === 'PARTNER_PREV' || event.type === 'PARTNER_REPLAY' || event.type === 'PARTNER_REGISTER') {
    if (!partnerMode(ctx) || state.kind !== 'scan') return state;
    const option = pageOptions(ctx, state.level, state.categoryIndex, state.page)[state.index];
    if (!option || event.optionId !== option.id) return state;
    if (event.type === 'PARTNER_REPLAY') {
      return { ...state, phase: 'speaking', audioFailed: false, pendingDecision: false, replay: (state.replay ?? 0) + 1 };
    }
    if (event.type === 'PARTNER_REGISTER') return choose(state, option, 'partner', ctx);
    return advancePartner(state, ctx, event.type === 'PARTNER_NEXT' ? 1 : -1);
  }

  if (event.type === 'TOUCH_SELECT') {
    if (state.kind !== 'scan') return state;
    const visible = pageOptions(ctx, state.level, state.categoryIndex, state.page);
    const inCategory = state.level === 'item' ? (ctx.categories[state.categoryIndex]?.pages.flat() ?? []) : [];
    const option =
      visible.find((candidate) => candidate.id === event.optionId) ??
      inCategory.find((candidate) => candidate.id === event.optionId) ??
      ctx.unvoiced?.find((candidate) => candidate.id === event.optionId);
    if (!option) return state;
    return choose(state, option, 'touch', ctx);
  }

  if (event.type === 'SOMETHING_ELSE') {
    if (state.kind === 'confirm' || state.kind === 'readback') {
      return { kind: 'somethingElse', categoryId: state.option.categoryId ?? null };
    }
    if (state.kind === 'scan' && state.level === 'category') return { kind: 'somethingElse', categoryId: null };
    if (state.kind === 'scan' && state.level === 'item') return nextItemPage(state, ctx);
    return state;
  }

  if (event.type === 'BACK') {
    if (state.kind === 'readback' || state.kind === 'confirm') return backToCategories(state);
    if (state.kind === 'scan' && state.level === 'item') return backToCategories(state);
    if (state.kind === 'callBell') return resumeScan(state);
    return state;
  }

  if (event.type === 'CALL_BELL') {
    if (state.kind !== 'scan') return state;
    const option = pageOptions(ctx, state.level, state.categoryIndex, state.page)[state.index];
    if (!option || option.kind !== 'call-bell') return state;
    return {
      kind: 'callBell',
      method: event.method,
      level: state.level,
      categoryIndex: state.categoryIndex,
      page: state.page,
      index: state.index,
      cycle: state.cycle,
      noiseNotice: state.noiseNotice,
      pendingLog: {
        itemId: 'urgent',
        categoryId: 'urgent',
        outcome: 'call-bell',
        method: event.method,
      },
    };
  }

  if (event.type === 'CALL_BELL_STOP') {
    if (state.kind !== 'callBell') return state;
    return resumeScan(state);
  }

  if (event.type === 'SUSTAINED_NOISE') {
    if (partnerMode(ctx) || state.kind !== 'scan' || state.phase !== 'listening') return state;
    const sustainedCount = state.sustainedCount + 1;
    return {
      ...state,
      sustainedCount,
      noiseNotice: true,
      suggestTouch: state.suggestTouch || sustainedCount >= 3,
      consecutiveSilentCycles: 0,
      cycleSilent: false,
    };
  }

  if (event.type === 'CONFIRM_YES') {
    if (state.kind !== 'confirm' || event.source !== 'caregiver') return state;
    if (state.option.kind === 'call-bell') return toCallBell(state);
    return toResult(state, 'caregiver');
  }

  if (event.type === 'CONFIRM_NO') {
    if (state.kind !== 'confirm' && state.kind !== 'readback') return state;
    return leaveCandidate(state, ctx, 'rejected', event.source);
  }

  if (event.type === 'CONFIRM_UNSURE') {
    if (state.kind !== 'confirm' && state.kind !== 'readback') return state;
    return leaveCandidate(state, ctx, 'unsure', event.source);
  }

  if (event.type === 'CONFIRM_TIMEOUT') {
    return state;
  }

  return state;
}

export function effectsFor(state: FlowState, ctx: FlowContext): Effect[] {
  const effects: Effect[] = [];
  const listening = state.kind === 'scan' && state.phase === 'listening';
  if (listening && voiceMode(ctx)) effects.push({ type: 'armMic' });
  else effects.push({ type: 'disarmMic' });

  if (state.kind === 'todayDrawer') effects.push({ type: 'openTodayDrawer' });
  if (state.kind === 'possible') {
    effects.push({ type: 'timer', ms: POSSIBLE_DWELL_MS, event: { type: 'CLIP_ENDED' } });
  }
  if (state.kind === 'scan' && state.phase === 'listening' && !partnerMode(ctx)) {
    effects.push(
      state.pendingDecision
        ? { type: 'timer', ms: MAX_PENDING_DECISION_MS, event: { type: 'PENDING_EXPIRED' } }
        : { type: 'timer', ms: ctx.listenMs, event: { type: 'LISTEN_TIMEOUT' } },
    );
  }

  // Touch lists stay put: partner and voice still advance. A direct open and any touch item page show the whole category.
  const touchList =
    ctx.responseMode === 'touch' &&
    ctx.badDayMode !== true &&
    state.kind === 'scan' &&
    (ctx.directTouch === true || state.level === 'item');
  if (touchList) {
    return effects.filter((effect) => effect.type !== 'timer').concat(
      state.pendingLog ? [{ type: 'log', selection: state.pendingLog }] : [],
    );
  }
  const line = spoken(state, ctx);
  if (line && !audioFailed(state)) {
    const play: Effect = { type: 'play', clip: line.clip, labelMr: line.labelMr };
    if (state.kind === 'readback' && (line.clip.recording || line.clip.seedClipKey)) {
      play.follow = { seedClipKey: 'confirm.right' };
      play.followLabel = mr['confirm.right'];
    }
    effects.push(play);
  }
  if (state.kind === 'result' && state.play === 'item' && state.pendingLog) {
    effects.push({ type: 'log', selection: state.pendingLog });
  }
  if ((state.kind === 'scan' || state.kind === 'paused' || state.kind === 'callBell') && state.pendingLog) {
    effects.push({ type: 'log', selection: state.pendingLog });
  }
  return effects;
}

/** Identity for timers and clips. Noise flags are omitted so a noise banner does not restart the window. */
export function timerKey(state: FlowState): string {
  switch (state.kind) {
    case 'scan':
      return `scan:${state.level}:${state.categoryIndex}:${state.page}:${state.index}:${state.cycle}:${state.phase}:${state.audioFailed}:${state.pendingDecision ? 'pending' : ''}:${state.pendingLog?.outcome ?? ''}:${state.notice ?? ''}:${state.expiredPendingDecisions ?? 0}:${state.replay ?? 0}`;
    case 'prompt':
      return `prompt:${state.audioFailed}`;
    case 'possible':
      return `possible:${state.option.id}`;
    case 'readback':
      return `readback:${state.option.id}:${state.audioFailed}`;
    case 'confirm':
      return `confirm:${state.option.id}`;
    case 'result':
      return `result:${state.option.id}:${state.play}:${state.audioFailed}`;
    case 'callBell':
      return `callBell:${state.method}:${state.index}`;
    default:
      return state.kind;
  }
}
