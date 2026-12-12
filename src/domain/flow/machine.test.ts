import { describe, expect, it } from 'vitest';
import { mr } from '../strings.mr';
import type { CategoryId, Item, ResponseMode } from '../types';
import type { Event, FlowContext, FlowState } from './events';
import { effectsFor, initialState, reduce, timerKey } from './machine';
import { allPages, buildFlowContext, callBellOption, pageOptions } from './options';
import { announcementFor, controlsFor, currentOption, keyAction, progress, readbackLine } from './selectors';
import { readRunOverride } from './testOverride';
import { listenWindowId } from './vocalGate';

function makeItem(id: string, categoryId: CategoryId, order: number, labelMr: string): Item {
  return {
    id,
    categoryId,
    labelMr,
    defaultOrder: order,
    archived: false,
    createdAt: 0,
    updatedAt: 0,
    icon: 'Package',
    seedClipKey: id,
  };
}

function ctxFor(mode: ResponseMode = 'touch', cycles = 2, itemsPerPage = 2): FlowContext {
  return buildFlowContext({
    items: [
      makeItem('stick', 'needs', 0, 'काठी'),
      makeItem('specs', 'needs', 1, 'चष्मा'),
      makeItem('radio', 'needs', 2, 'रेडिओ'),
      makeItem('water', 'needs', 9, 'पाणी'),
      { ...makeItem('hidden', 'body', 0, 'लपलेलं'), archived: true },
    ],
    responseMode: mode,
    cycles,
    itemsPerPage,
    listenMs: 3500,
  });
}

const touch = ctxFor('touch');
const voice = ctxFor('voice');
const caregiverConfirm = ctxFor('voice-caregiver-confirm');

function offerBell(ctx: FlowContext): FlowContext {
  return { ...ctx, rootOptions: [callBellOption(), ...ctx.rootOptions.filter((option) => option.kind !== 'call-bell')] };
}

function step(state: FlowState, event: Event, ctx: FlowContext = touch): FlowState {
  return reduce(state, event, ctx);
}

function categorySpeaking(ctx: FlowContext = touch): FlowState {
  return step(step(initialState, { type: 'START' }, ctx), { type: 'CLIP_ENDED' }, ctx);
}

function categoryListening(ctx: FlowContext = touch): FlowState {
  return step(categorySpeaking(ctx), { type: 'CLIP_ENDED' }, ctx);
}

function itemSpeaking(ctx: FlowContext = touch): FlowState {
  return step(categorySpeaking(ctx), { type: 'TOUCH_SELECT', optionId: 'needs' }, ctx);
}

function confirmState(ctx: FlowContext = touch): FlowState {
  let state = itemSpeaking(ctx);
  state = step(state, { type: 'TOUCH_SELECT', optionId: 'stick' }, ctx);
  state = step(state, { type: 'CLIP_ENDED' }, ctx);
  return step(state, { type: 'CLIP_ENDED' }, ctx);
}

function logOf(state: FlowState, ctx: FlowContext = touch) {
  return effectsFor(state, ctx).find((effect) => effect.type === 'log');
}

describe('flow reducer rules 1–21', () => {
  it('rule 1: idle + START → prompt', () => {
    expect(step(initialState, { type: 'START' })).toEqual({ kind: 'prompt', audioFailed: false });
  });

  it('rule 2: prompt + CLIP_ENDED → category scan speaking at the first option', () => {
    const next = step(step(initialState, { type: 'START' }), { type: 'CLIP_ENDED' });
    expect(next).toMatchObject({
      kind: 'scan',
      level: 'category',
      index: 0,
      page: 0,
      cycle: 1,
      phase: 'speaking',
    });
    expect(currentOption(next, touch)?.id).toBe('person');
  });

  it('rule 3: scan speaking + CLIP_ENDED → listening, and the mic stays disarmed while speaking', () => {
    const speaking = categorySpeaking(voice);
    const listening = step(speaking, { type: 'CLIP_ENDED' }, voice);
    expect(listening).toMatchObject({ kind: 'scan', phase: 'listening', index: 0, cycle: 1 });
    expect(effectsFor(speaking, voice).some((effect) => effect.type === 'armMic')).toBe(false);
    expect(effectsFor(listening, voice)).toEqual(
      expect.arrayContaining([
        { type: 'armMic' },
        { type: 'timer', ms: 3500, event: { type: 'LISTEN_TIMEOUT' } },
      ]),
    );
    expect(effectsFor(categoryListening(touch), touch).some((effect) => effect.type === 'armMic')).toBe(false);
  });

  it('opens one category and speaks that category first', () => {
    const opened = step(step(initialState, { type: 'START' }), { type: 'OPEN_CATEGORY', categoryId: 'needs' });
    expect(opened).toMatchObject({ kind: 'scan', level: 'item', phase: 'speaking', index: 0 });
    expect(currentOption(opened, touch)?.labelMr).toBe('काठी');
    const speaking = categorySpeaking();
    expect(step(speaking, { type: 'OPEN_CATEGORY', categoryId: 'needs' })).toBe(speaking);
  });

  it('rule 4: listen timeout speaks the next option, then the next cycle, then pauses', () => {
    let state = categoryListening();
    state = step(state, { type: 'LISTEN_TIMEOUT' });
    expect(state).toMatchObject({ kind: 'scan', phase: 'speaking', index: 1, cycle: 1 });
    state = step(state, { type: 'CLIP_ENDED' });
    state = step(state, { type: 'LISTEN_TIMEOUT' });
    expect(state).toMatchObject({ phase: 'speaking', index: 2, cycle: 1 });
    expect(currentOption(state, touch)?.kind).not.toBe('else');

    const once = ctxFor('touch', 1);
    let continued = categoryListening(once);
    for (
      let guard = 0;
      guard < 40 && !(continued.kind === 'scan' && continued.cycle === 2 && continued.index === 0);
      guard += 1
    ) {
      if (continued.kind !== 'scan') break;
      continued =
        continued.phase === 'speaking'
          ? step(continued, { type: 'CLIP_ENDED' }, once)
          : step(continued, { type: 'LISTEN_TIMEOUT' }, once);
    }
    expect(continued).toMatchObject({ kind: 'paused', reason: 'silent' });
  });

  it('rule 5: a sound at category level opens items; a sound at item level is only possible', () => {
    let offered = categoryListening(voice);
    for (let guard = 0; guard < 12 && currentOption(offered, voice)?.id !== 'needs'; guard += 1) {
      offered =
        offered.kind === 'scan' && offered.phase === 'speaking'
          ? step(offered, { type: 'CLIP_ENDED' }, voice)
          : step(offered, { type: 'LISTEN_TIMEOUT' }, voice);
    }
    if (offered.kind === 'scan' && offered.phase === 'speaking') offered = step(offered, { type: 'CLIP_ENDED' }, voice);
    const opened = step(offered, { type: 'SOUND' }, voice);
    expect(opened).toMatchObject({ kind: 'scan', level: 'item', phase: 'speaking', index: 0, cycle: 1 });
    expect(currentOption(opened, voice)?.id).toBe('stick');
    const listening = step(opened, { type: 'CLIP_ENDED' }, voice);
    const possible = step(listening, { type: 'SOUND' }, voice);
    expect(possible).toMatchObject({ kind: 'possible', source: 'voice', option: { id: 'stick' } });
    expect(effectsFor(possible, voice).some((effect) => effect.type === 'armMic')).toBe(false);
    const speaking = categorySpeaking(voice);
    expect(step(speaking, { type: 'SOUND' }, voice)).toBe(speaking);
  });

  it('rule 6: touch selects during speaking or listening, including before the listen window', () => {
    const opened = step(categorySpeaking(), { type: 'TOUCH_SELECT', optionId: 'needs' });
    expect(opened).toMatchObject({ kind: 'scan', level: 'item', phase: 'speaking' });
    const possible = step(opened, { type: 'TOUCH_SELECT', optionId: 'stick' });
    expect(possible).toMatchObject({ kind: 'possible', source: 'touch', option: { id: 'stick' } });
  });

  it('rule 7: a caregiver guess from an active run opens that item as possible', () => {
    const prompt = step(initialState, { type: 'START' });
    const possible = step(prompt, { type: 'CAREGIVER_GUESS', itemId: 'water' });
    expect(possible).toMatchObject({
      kind: 'possible',
      source: 'caregiver',
      option: { id: 'water', labelMr: 'पाणी' },
    });
    expect(step({ kind: 'stopped' }, { type: 'CAREGIVER_GUESS', itemId: 'water' })).toEqual({ kind: 'stopped' });
  });

  it('rule 8: possible holds for 600 ms, then becomes read-back', () => {
    const possible = step(itemSpeaking(), { type: 'TOUCH_SELECT', optionId: 'stick' });
    expect(possible.kind).toBe('possible');
    expect(effectsFor(possible, touch)).toContainEqual({
      type: 'timer',
      ms: 600,
      event: { type: 'CLIP_ENDED' },
    });
    const readback = step(possible, { type: 'CLIP_ENDED' });
    expect(readback).toMatchObject({ kind: 'readback', option: { id: 'stick' } });
  });

  it('rule 9: read-back ending opens confirm with deadline listenMs + 1500', () => {
    const readback = step(step(itemSpeaking(), { type: 'TOUCH_SELECT', optionId: 'stick' }), { type: 'CLIP_ENDED' });
    const confirm = step(readback, { type: 'CLIP_ENDED' });
    expect(confirm).toMatchObject({
      kind: 'confirm',
      heardHa: false,
      ignoredConfirmSounds: 0,
      option: { id: 'stick' },
    });
    expect(effectsFor(confirm, touch).some((effect) => effect.type === 'timer')).toBe(false);
    expect(effectsFor(confirm, touch).some((effect) => effect.type === 'armMic')).toBe(false);
  });

  it('rule 10: a sound during confirm never confirms, and each extra हा is counted', () => {
    for (const sample of [voice, caregiverConfirm, touch]) {
      const confirm = confirmState(sample);
      const once = step(confirm, { type: 'SOUND' }, sample);
      expect(once.kind).toBe('confirm');
      expect(once).toMatchObject({ heardHa: true, ignoredConfirmSounds: 1 });
      const twice = step(once, { type: 'SOUND' }, sample);
      expect(twice).toMatchObject({ kind: 'confirm', heardHa: true, ignoredConfirmSounds: 2 });
    }

    const waiting = confirmState(caregiverConfirm);
    const heard = step(waiting, { type: 'SOUND' }, caregiverConfirm);
    expect(effectsFor(heard, caregiverConfirm).some((effect) => effect.type === 'armMic')).toBe(false);
    expect(effectsFor(heard, caregiverConfirm).some((effect) => effect.type === 'disarmMic')).toBe(true);
    expect(step(waiting, { type: 'LISTEN_TIMEOUT' }, caregiverConfirm)).toBe(waiting);
    const timed = step(waiting, { type: 'CONFIRM_TIMEOUT' }, caregiverConfirm);
    expect(timed).toBe(waiting);
  });

  it('rule 11: only caregiver हो confirms; voice and touch हो do nothing', () => {
    const waiting = confirmState(caregiverConfirm);
    expect(step(waiting, { type: 'CONFIRM_YES', source: 'touch' }, caregiverConfirm)).toBe(waiting);
    expect(step(waiting, { type: 'CONFIRM_YES', source: 'voice' }, caregiverConfirm)).toBe(waiting);
    const voiceWaiting = confirmState(voice);
    expect(step(voiceWaiting, { type: 'CONFIRM_YES', source: 'voice' }, voice)).toBe(voiceWaiting);
    expect(step(voiceWaiting, { type: 'CONFIRM_YES', source: 'touch' }, voice)).toBe(voiceWaiting);
    const caregiverResult = step(waiting, { type: 'CONFIRM_YES', source: 'caregiver' }, caregiverConfirm);
    expect(caregiverResult).toMatchObject({
      kind: 'result',
      pendingLog: { outcome: 'confirmed', method: 'caregiver', itemId: 'stick' },
    });
    expect(step(itemSpeaking(), { type: 'CONFIRM_YES', source: 'touch' }).kind).toBe('scan');
    expect(step(itemSpeaking(), { type: 'CONFIRM_YES', source: 'caregiver' }).kind).toBe('scan');
  });

  it('rule 12: नाही returns to the next option and logs rejected, never confirmed', () => {
    const next = step(confirmState(), { type: 'CONFIRM_NO', source: 'touch' });
    expect(next).toMatchObject({
      kind: 'scan',
      level: 'item',
      phase: 'speaking',
      index: 1,
      notice: 'rejected',
      pendingLog: { outcome: 'rejected', method: 'touch', itemId: 'stick' },
    });
    expect(currentOption(next, touch)?.labelMr).toBe('चष्मा');
    expect(logOf(next)).toMatchObject({ type: 'log', selection: { outcome: 'rejected' } });
    expect(logOf(next)?.type === 'log' && logOf(next)).not.toMatchObject({ selection: { outcome: 'confirmed' } });
  });

  it('rule 13: an unresolved confirm waits, and STOP still leaves it', () => {
    const confirm = confirmState();
    expect(step(confirm, { type: 'LISTEN_TIMEOUT' })).toBe(confirm);
    expect(step(confirm, { type: 'CONFIRM_TIMEOUT' })).toBe(confirm);
    expect(effectsFor(confirm, touch).some((effect) => effect.type === 'timer')).toBe(false);
    expect(step(confirm, { type: 'STOP' })).toEqual({ kind: 'stopped' });
  });

  it('rule 14: sustained noise does not select, and the third one suggests touch', () => {
    const listening = step(itemSpeaking(), { type: 'CLIP_ENDED' });
    if (listening.kind !== 'scan') throw new Error('expected scan');
    const once = step(listening, { type: 'SUSTAINED_NOISE' });
    expect(once).toMatchObject({
      kind: 'scan',
      phase: 'listening',
      index: 0,
      noiseNotice: true,
      suggestTouch: false,
      sustainedCount: 1,
    });
    expect(timerKey(once)).toBe(timerKey(listening));
    let noisy: FlowState = listening;
    for (let count = 0; count < 3; count += 1) noisy = step(noisy, { type: 'SUSTAINED_NOISE' });
    expect(noisy).toMatchObject({ kind: 'scan', phase: 'listening', suggestTouch: true, sustainedCount: 3 });
    expect(step(itemSpeaking(), { type: 'SUSTAINED_NOISE' })).toEqual(itemSpeaking());
  });

  it('rule 15: voice pages with दुसरं काही, and touch opens the panel once every item is on screen', () => {
    const paged = ctxFor('voice', 2, 2);
    const nextPage = step(itemSpeaking(paged), { type: 'TOUCH_SELECT', optionId: 'else' }, paged);
    expect(nextPage).toMatchObject({ kind: 'scan', level: 'item', page: 1, index: 0, phase: 'speaking' });
    expect(currentOption(nextPage, paged)?.labelMr).toBe('रेडिओ');
    const panel = step(nextPage, { type: 'SOMETHING_ELSE' }, paged);
    expect(panel).toEqual({ kind: 'somethingElse', categoryId: 'needs' });
    expect(step(itemSpeaking(), { type: 'TOUCH_SELECT', optionId: 'else' })).toEqual({
      kind: 'somethingElse',
      categoryId: 'needs',
    });
  });

  it('rule 16: दुसरं काही at category level opens the something-else panel', () => {
    expect(step(categorySpeaking(), { type: 'TOUCH_SELECT', optionId: 'else' })).toEqual({
      kind: 'somethingElse',
      categoryId: null,
    });
    expect(step(categoryListening(), { type: 'SOMETHING_ELSE' })).toEqual({
      kind: 'somethingElse',
      categoryId: null,
    });
  });

  it('rule 17: back at item level returns to the first category', () => {
    const back = step(itemSpeaking(), { type: 'BACK' });
    expect(back).toMatchObject({ kind: 'scan', level: 'category', phase: 'speaking', index: 0, cycle: 1 });
    const page = step(itemSpeaking(), { type: 'TOUCH_SELECT', optionId: 'back' });
    expect(page).toMatchObject({ kind: 'scan', level: 'category', index: 0 });
    expect(step(categorySpeaking(), { type: 'BACK' })).toEqual(categorySpeaking());
  });

  it('rule 18: STOP from a running state is stopped immediately', () => {
    const started = performance.now();
    const stopped = step(confirmState(), { type: 'STOP' });
    expect(stopped).toEqual({ kind: 'stopped' });
    expect(performance.now() - started).toBeLessThan(100);
    expect(effectsFor(stopped, voice).some((effect) => effect.type === 'armMic')).toBe(false);
  });

  it('rule 19: a microphone error offers the error state', () => {
    expect(step(categorySpeaking(), { type: 'MIC_ERROR', reason: 'denied' })).toEqual({
      kind: 'error',
      reason: 'denied',
    });
    expect(step(confirmState(), { type: 'MIC_ERROR', reason: 'missing' })).toEqual({
      kind: 'error',
      reason: 'missing',
    });
    expect(controlsFor({ kind: 'error', reason: 'denied' })).toMatchObject({ stop: true, useTouch: true });
  });

  it('rule 20: a clip error keeps the caption timing and then continues', () => {
    const speaking = categorySpeaking();
    const failed = step(speaking, { type: 'AUDIO_ERROR', reason: 'fetch 404' });
    expect(failed).toMatchObject({ kind: 'scan', phase: 'speaking', audioFailed: true, index: 0 });
    const effects = effectsFor(failed, touch);
    expect(effects.some((effect) => effect.type === 'play')).toBe(false);
    expect(effects.some((effect) => effect.type === 'timer')).toBe(false);
    expect(effects.some((effect) => effect.type === 'disarmMic')).toBe(true);
    expect(controlsFor(failed).retry).toBe(true);
    expect(controlsFor(failed).useTouch).toBe(true);
    expect(step(failed, { type: 'RETRY_CLIP' })).toMatchObject({ kind: 'scan', phase: 'speaking', audioFailed: false });
    const prompt = step(step(initialState, { type: 'START' }), { type: 'AUDIO_ERROR', reason: 'decode' });
    expect(step(prompt, { type: 'CLIP_ENDED' })).toBe(prompt);
  });

  it('rule 21: result plays the item clip and the recorded-selection clip once, and restart returns to the prompt', () => {
    const result = step(confirmState(), { type: 'CONFIRM_YES', source: 'caregiver' });
    expect(result).toMatchObject({ kind: 'result', play: 'item' });
    expect(effectsFor(result, touch)).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ type: 'play', clip: { seedClipKey: 'stick' }, labelMr: 'काठी' }),
        expect.objectContaining({
          type: 'log',
          selection: expect.objectContaining({ outcome: 'confirmed', itemId: 'stick', method: 'caregiver' }),
        }),
      ]),
    );
    const category = step(result, { type: 'CLIP_ENDED' });
    expect(category).toMatchObject({ kind: 'result', play: 'category', resultClipKey: 'result.line' });
    expect(effectsFor(category, touch).some((effect) => effect.type === 'log')).toBe(false);
    expect(effectsFor(category, touch)).toContainEqual({
      type: 'play',
      clip: { seedClipKey: 'result.line' },
      labelMr: mr['result.line'],
    });
    const done = step(category, { type: 'CLIP_ENDED' });
    expect(done).toMatchObject({ kind: 'result', play: 'done' });
    expect(effectsFor(done, touch).some((effect) => effect.type === 'play')).toBe(false);
    expect(step(done, { type: 'CLIP_ENDED' })).toMatchObject({ play: 'done' });
    expect(step(result, { type: 'RESTART' })).toEqual({ kind: 'prompt', audioFailed: false });
  });
});

describe('read-back, silence, bad day, and the call bell', () => {
  it('plays the item clip and then बरोबर? on read-back when a clip exists', () => {
    const readback = step(step(itemSpeaking(), { type: 'TOUCH_SELECT', optionId: 'stick' }), { type: 'CLIP_ENDED' });
    const play = effectsFor(readback, touch).find((effect) => effect.type === 'play');
    expect(play).toMatchObject({
      clip: { seedClipKey: 'stick' },
      follow: { seedClipKey: 'confirm.right' },
      followLabel: mr['confirm.right'],
    });
  });

  it('माहित नाही logs unsure and returns to the scan without a rejection notice', () => {
    const next = step(confirmState(), { type: 'CONFIRM_UNSURE', source: 'caregiver' });
    expect(next.kind).toBe('scan');
    expect(next).toMatchObject({
      pendingLog: { outcome: 'unsure', method: 'caregiver', itemId: 'stick' },
    });
    expect(next.kind === 'scan' ? next.notice : 'kept').toBeUndefined();
    expect(logOf(next)).toMatchObject({ type: 'log', selection: { outcome: 'unsure' } });
    expect(next.kind).not.toBe('result');
  });

  it('मागे जा during confirm returns to the category list without confirming', () => {
    const back = step(confirmState(), { type: 'BACK' });
    expect(back).toMatchObject({ kind: 'scan', level: 'category', phase: 'speaking', index: 0 });
    expect(logOf(back)).toBeUndefined();
    expect(back.kind).not.toBe('result');
  });

  it('pauses after two fully silent passes and a rejection clears that count', () => {
    const quiet = buildFlowContext({
      items: [
        makeItem('seed.food.water', 'needs', 0, 'पाणी'),
        makeItem('seed.body.bathroom', 'body', 0, 'बाथरूम'),
      ],
      responseMode: 'touch',
      cycles: 2,
      itemsPerPage: 4,
      listenMs: 1000,
      badDayMode: true,
    });
    expect(quiet.listenMs).toBe(4500);
    expect(quiet.rootOptions.map((option) => option.labelMr)).toEqual(['पाणी', 'बाथरूम']);
    expect(quiet.unvoiced?.map((option) => option.labelMr)).toEqual(['घरच्यांना बोलवा']);
    expect(quiet.unvoiced?.[0]?.clip).toEqual({});
    const listening = categoryListening(quiet);
    expect(effectsFor(listening, quiet)).toContainEqual({
      type: 'timer',
      ms: 4500,
      event: { type: 'LISTEN_TIMEOUT' },
    });

    const once = finishSilentPasses(1, quiet, listening);
    expect(once).toMatchObject({ kind: 'scan', consecutiveSilentCycles: 1, cycle: 2 });
    const paused = finishSilentPasses(1, quiet, once);
    expect(paused).toMatchObject({ kind: 'paused', reason: 'silent' });

    let marked = finishSilentPasses(1, quiet, listening);
    expect(marked.kind).toBe('scan');
    marked = step(marked, { type: 'TOUCH_SELECT', optionId: 'seed.food.water' }, quiet);
    marked = step(marked, { type: 'CLIP_ENDED' }, quiet);
    marked = step(marked, { type: 'CLIP_ENDED' }, quiet);
    const rejected = step(marked, { type: 'CONFIRM_NO', source: 'touch' }, quiet);
    expect(rejected.kind === 'scan' ? rejected.consecutiveSilentCycles : -1).toBe(0);
    let afterReject = rejected;
    for (
      let pass = 0;
      pass < 2 && afterReject.kind === 'scan' && afterReject.consecutiveSilentCycles < 1;
      pass += 1
    ) {
      afterReject = finishSilentPasses(1, quiet, afterReject);
    }
    expect(afterReject.kind).not.toBe('paused');
    expect(afterReject.kind === 'scan' ? afterReject.consecutiveSilentCycles : 0).toBe(1);
  });

  it('starts inside आज when START names that category', () => {
    const started = step(initialState, { type: 'START', startCategoryId: 'today' });
    expect(started).toMatchObject({ kind: 'prompt', startCategoryId: 'today' });
    const opened = step(started, { type: 'CLIP_ENDED' });
    expect(opened).toMatchObject({ kind: 'scan', level: 'item' });
    if (opened.kind === 'scan') expect(touch.categories[opened.categoryIndex]?.option.id).toBe('today');
  });

  it('a short हा or tap on तातडीचं reaches confirm, and only caregiver हो rings it', () => {
    const offeredCtx = offerBell(voice);
    const offered = categoryListening(offeredCtx);
    expect(currentOption(offered, offeredCtx)?.kind).toBe('call-bell');
    const voiced = step(offered, { type: 'SOUND' }, offeredCtx);
    expect(voiced).toMatchObject({ kind: 'possible', source: 'voice', option: { kind: 'call-bell', id: 'urgent' } });
    expect(voiced.kind).not.toBe('callBell');
    const tapped = step(offered, { type: 'TOUCH_SELECT', optionId: 'urgent' }, offeredCtx);
    expect(tapped).toMatchObject({ kind: 'possible', source: 'touch', option: { id: 'urgent' } });
    const readback = step(step(tapped, { type: 'CLIP_ENDED' }, offeredCtx), { type: 'CLIP_ENDED' }, offeredCtx);
    expect(readback.kind).toBe('confirm');
    const heard = step(readback, { type: 'SOUND' }, offeredCtx);
    const again = step(heard, { type: 'SOUND' }, offeredCtx);
    expect(again).toMatchObject({ kind: 'confirm', heardHa: true, ignoredConfirmSounds: 2 });
    expect(step(again, { type: 'CONFIRM_YES', source: 'voice' }, offeredCtx)).toBe(again);
    expect(step(again, { type: 'CONFIRM_YES', source: 'touch' }, offeredCtx)).toBe(again);
    const bell = step(again, { type: 'CONFIRM_YES', source: 'caregiver' }, offeredCtx);
    expect(bell).toMatchObject({
      kind: 'callBell',
      method: 'caregiver',
      pendingLog: { outcome: 'call-bell', method: 'caregiver', itemId: 'urgent', categoryId: 'urgent' },
    });
    expect(bell.kind).not.toBe('result');
    expect(logOf(bell, offeredCtx)).toMatchObject({ selection: { outcome: 'call-bell', method: 'caregiver' } });
  });

  it('rings तातडीचं only while it is offered, and never confirms a request', () => {
    const offeredCtx = offerBell(voice);
    const offered = categoryListening(offeredCtx);
    expect(currentOption(offered, offeredCtx)?.kind).toBe('call-bell');
    const bell = step(offered, { type: 'CALL_BELL', method: 'voice' }, offeredCtx);
    expect(bell).toMatchObject({
      kind: 'callBell',
      noiseNotice: false,
      pendingLog: { outcome: 'call-bell', method: 'voice', itemId: 'urgent', categoryId: 'urgent' },
    });
    const noisy = step(offered, { type: 'SUSTAINED_NOISE' }, offeredCtx);
    expect(step(noisy, { type: 'CALL_BELL', method: 'voice' }, offeredCtx)).toMatchObject({
      kind: 'callBell',
      noiseNotice: true,
    });
    expect(bell.kind).not.toBe('result');
    expect(logOf(bell, offeredCtx)).toMatchObject({ selection: { outcome: 'call-bell' } });
    const resumed = step(bell, { type: 'CALL_BELL_STOP' }, offeredCtx);
    expect(resumed).toMatchObject({ kind: 'scan', phase: 'listening' });
    expect(resumed.kind).not.toBe('result');

    const needs = step(categorySpeaking(voice), { type: 'TOUCH_SELECT', optionId: 'needs' }, voice);
    const itemListen = step(needs, { type: 'CLIP_ENDED' }, voice);
    expect(step(itemListen, { type: 'CALL_BELL', method: 'voice' }, voice)).toBe(itemListen);
    expect(step(confirmState(voice), { type: 'CALL_BELL', method: 'touch' }, voice).kind).toBe('confirm');
  });

  it('keeps all six topics when body, needs, and person have no items', () => {
    const empty = buildFlowContext({
      items: [],
      responseMode: 'touch',
      cycles: 2,
      itemsPerPage: 4,
      listenMs: 2500,
    });
    expect(empty.rootOptions.map((option) => option.labelMr)).toEqual([
      mr['domain.people'],
      mr['domain.activities'],
      mr['domain.feelings'],
      mr['domain.household'],
      mr['domain.needs'],
      mr['today.drawer'],
      mr['cat.else'],
    ]);
    const opened = step(step(initialState, { type: 'START' }, empty), { type: 'OPEN_CATEGORY', categoryId: 'body' }, empty);
    expect(opened.kind).toBe('scan');
    if (opened.kind !== 'scan') return;
    const labels = pageOptions(empty, opened.level, opened.categoryIndex, opened.page).map((option) => option.labelMr);
    expect(labels).not.toContain(mr['empty.category']);
    expect(labels).toContain(mr['confirm.back']);
    expect(labels).toContain(mr['cat.else']);
    expect(controlsFor(opened).stop).toBe(true);
    expect(step(opened, { type: 'SOUND' }, empty).kind).not.toBe('result');
  });

  it('scans recorded today cards from आजच्या गोष्टी and leaves heard cards with the household', () => {
    const ctx = buildFlowContext({
      items: [],
      todayCards: [
        { id: 'later', text: 'पंखा लावा', bucket: 'today', order: 1 },
        { id: 'first', text: 'दिवा लावा', bucket: 'today', order: 0 },
        { id: 'heard-one', text: 'कोणी आलं होतं का?', bucket: 'heard', order: 0 },
      ],
      responseMode: 'touch',
      cycles: 1,
      itemsPerPage: 4,
      listenMs: 2500,
    });
    const stories = ctx.categories.find((category) => category.option.id === 'say');
    expect(stories?.option.labelMr).toBe(mr['today.drawer']);
    expect(stories?.option.clip).toEqual({ seedClipKey: 'cat.today' });
    expect(stories?.pages[0]?.map((option) => option.labelMr)).toEqual([
      'दिवा लावा',
      'पंखा लावा',
      mr['nav.back'],
      mr['cat.else'],
    ]);
    const household = ctx.categories.find((category) => category.option.id === 'today');
    expect(household?.pages[0]?.map((option) => option.labelMr)).toContain('कोणी आलं होतं का?');
  });

  it('नाही, माहित नाही, and मागे जा leave read-back, and हो does not confirm it', () => {
    const readback = step(step(itemSpeaking(), { type: 'TOUCH_SELECT', optionId: 'stick' }), { type: 'CLIP_ENDED' });
    expect(readback.kind).toBe('readback');
    expect(controlsFor(readback)).toMatchObject({ yes: false, no: true, unsure: true, back: true, stop: true });
    expect(step(readback, { type: 'CONFIRM_YES', source: 'caregiver' })).toBe(readback);

    const rejected = step(readback, { type: 'CONFIRM_NO', source: 'touch' });
    expect(rejected).toMatchObject({
      kind: 'scan',
      level: 'item',
      phase: 'speaking',
      pendingLog: { outcome: 'rejected', itemId: 'stick' },
    });
    expect(rejected.kind).not.toBe('result');
    expect(effectsFor(rejected, touch).some((effect) => effect.type === 'play' && effect.labelMr.includes('बरोबर'))).toBe(
      false,
    );

    const unsure = step(readback, { type: 'CONFIRM_UNSURE', source: 'caregiver' });
    expect(unsure).toMatchObject({ kind: 'scan', pendingLog: { outcome: 'unsure', itemId: 'stick' } });
    expect(unsure.kind === 'scan' ? unsure.notice : 'kept').toBeUndefined();

    const back = step(readback, { type: 'BACK' });
    expect(back).toMatchObject({ kind: 'scan', level: 'category', phase: 'speaking' });
    expect(logOf(back)).toBeUndefined();
  });

  it('pauses after one silent pass when cycles is 1, and after two when cycles is 2', () => {
    const once = ctxFor('touch', 1);
    expect(finishSilentPasses(1, once, categoryListening(once))).toMatchObject({ kind: 'paused', reason: 'silent' });
    const twice = ctxFor('touch', 2);
    const mid = finishSilentPasses(1, twice, categoryListening(twice));
    expect(mid).toMatchObject({ kind: 'scan', consecutiveSilentCycles: 1 });
    expect(finishSilentPasses(1, twice, mid)).toMatchObject({ kind: 'paused', reason: 'silent' });
    const five = ctxFor('touch', 9);
    expect(five.cycles).toBe(5);
    expect(finishSilentPasses(2, five, categoryListening(five)).kind).toBe('scan');
  });

  it('a noisy pass does not count as silent, and two later silent passes pause', () => {
    const quiet = buildFlowContext({
      items: [
        makeItem('seed.food.water', 'needs', 0, 'पाणी'),
        makeItem('seed.body.bathroom', 'body', 0, 'बाथरूम'),
      ],
      responseMode: 'touch',
      cycles: 2,
      itemsPerPage: 4,
      listenMs: 1000,
      badDayMode: true,
    });
    let noisy = categoryListening(quiet);
    noisy = step(noisy, { type: 'SUSTAINED_NOISE' }, quiet);
    expect(noisy.kind === 'scan' ? noisy.cycleSilent : true).toBe(false);
    const afterNoise = finishSilentPasses(1, quiet, noisy);
    expect(afterNoise.kind).toBe('scan');
    expect(afterNoise.kind === 'scan' ? afterNoise.consecutiveSilentCycles : -1).toBe(0);

    const firstSilent = finishSilentPasses(1, quiet, afterNoise);
    expect(firstSilent.kind).toBe('scan');
    expect(firstSilent.kind === 'scan' ? firstSilent.consecutiveSilentCycles : -1).toBe(1);
    const paused = finishSilentPasses(1, quiet, firstSilent);
    expect(paused).toMatchObject({ kind: 'paused', reason: 'silent' });
  });
});

describe('flow rules', () => {
  it('puts दुसरं काही last on every page', () => {
    expect(touch.categories.map((category) => category.option.id)).toEqual([
      'person',
      'activities',
      'body',
      'today',
      'needs',
      'say',
    ]);
    for (const page of allPages(touch)) {
      expect(page.length).toBeGreaterThan(0);
      expect(page.at(-1)?.kind).toBe('else');
      expect(page.filter((option) => option.kind === 'else')).toHaveLength(1);
    }
    for (const category of touch.categories) {
      for (const page of category.pages) {
        expect(page.some((option) => option.kind === 'back')).toBe(true);
        expect(page.at(-1)?.kind).toBe('else');
      }
    }
  });

  it('reaches result only from confirm, never arms the mic while speaking, and STOP stops every state', () => {
    const script: Event[] = [
      { type: 'START' },
      { type: 'CLIP_ENDED' },
      { type: 'TOUCH_SELECT', optionId: 'needs' },
      { type: 'TOUCH_SELECT', optionId: 'stick' },
      { type: 'CLIP_ENDED' },
      { type: 'CLIP_ENDED' },
      { type: 'CONFIRM_YES', source: 'caregiver' },
    ];
    let state = initialState;
    for (const event of script) {
      const next = step(state, event, voice);
      if (next.kind === 'result') expect(state.kind).toBe('confirm');
      state = next;
    }
    expect(state.kind).toBe('result');

    const catalog = everyState();
    const names = new Set(catalog.map((sample) => (sample.kind === 'scan' ? `scan.${sample.phase}` : sample.kind)));
    for (const name of [
      'idle',
      'prompt',
      'scan.speaking',
      'scan.listening',
      'possible',
      'readback',
      'confirm',
      'result',
      'somethingElse',
      'paused',
      'stopped',
      'error',
    ]) {
      expect(names.has(name)).toBe(true);
    }
    for (const sample of catalog) {
      expect(step(sample, { type: 'STOP' }, voice)).toEqual({ kind: 'stopped' });
      if (sample.kind === 'prompt' || sample.kind === 'readback' || (sample.kind === 'scan' && sample.phase === 'speaking')) {
        expect(effectsFor(sample, voice).some((effect) => effect.type === 'armMic')).toBe(false);
      }
    }

    const pool = eventPool();
    for (let seed = 1; seed <= 40; seed += 1) {
      const random = mulberry32(seed);
      let cursor = initialState;
      for (let length = 0; length < 30; length += 1) {
        const event = pool[Math.floor(random() * pool.length)]!;
        const next = step(cursor, event, voice);
        if (next.kind === 'result' && cursor.kind !== 'result') expect(cursor.kind).toBe('confirm');
        const armed = effectsFor(next, voice).some((effect) => effect.type === 'armMic');
        const speaking =
          next.kind === 'prompt' ||
          next.kind === 'readback' ||
          (next.kind === 'scan' && next.phase === 'speaking');
        if (speaking) expect(armed).toBe(false);
        if (armed) {
          expect(next.kind === 'scan' && next.phase === 'listening').toBe(true);
        }
        expect(step(next, { type: 'STOP' }, voice)).toEqual({ kind: 'stopped' });
        for (const page of allPages(voice)) expect(page.at(-1)?.kind).toBe('else');
        cursor = next;
      }
    }
  });
});

describe('category exhaustion', () => {
  it('offers every page in order twice and pauses with no mic, timer or playback', () => {
    // A one-pass root setting still offers each item twice.
    const voice = ctxFor('voice', 1);
    let state = itemSpeaking(voice);
    if (state.kind !== 'scan') throw new Error('expected item scan');
    const categoryIndex = state.categoryIndex;
    const pages = voice.categories[categoryIndex]!.pages;
    expect(pages.length).toBeGreaterThan(1);
    for (const pass of [1, 2]) {
      for (const page of pages) {
        for (const option of page) {
          expect(state).toMatchObject({ kind: 'scan', cycle: pass });
          expect(currentOption(state, voice)?.id).toBe(option.id);
          state = step(step(state, { type: 'CLIP_ENDED' }, voice), { type: 'LISTEN_TIMEOUT' }, voice);
        }
      }
    }
    expect(state).toEqual({ kind: 'categoryExhausted', categoryIndex });
    expect(effectsFor(state, voice)).toEqual([{ type: 'disarmMic' }]);
    for (const type of ['SOUND', 'LISTEN_TIMEOUT', 'PENDING_EXPIRED', 'CLIP_ENDED', 'SUSTAINED_NOISE'] as const) {
      expect(step(state, { type }, voice)).toBe(state);
    }
    expect(step(state, { type: 'REPLAY_CATEGORY' }, voice)).toMatchObject({
      kind: 'scan', level: 'item', categoryIndex, index: 0, page: 0, cycle: 1, consecutiveSilentCycles: 0,
    });
    expect(step(state, { type: 'BACK' }, voice)).toMatchObject({ kind: 'scan', level: 'category', index: 0 });
    const drawer = step(state, { type: 'OPEN_TODAY_DRAWER' }, voice);
    expect(effectsFor(drawer, voice)).toEqual([{ type: 'disarmMic' }, { type: 'openTodayDrawer' }]);
    expect(step(state, { type: 'STOP' }, voice)).toEqual({ kind: 'stopped' });
  });
});

describe('pending listen window', () => {
  it('holds the originating option, then expires without selecting the next one', () => {
    const listening = step(itemSpeaking(voice), { type: 'CLIP_ENDED' }, voice);
    if (listening.kind !== 'scan') throw new Error('expected scan');
    const held = step(listening, { type: 'HOLD_PENDING', at: 1_000 }, voice);
    expect(held).toMatchObject({
      kind: 'scan',
      phase: 'listening',
      pendingDecision: true,
      index: listening.index,
      pendingStartedAt: 1_000,
      pendingDeadlineAt: 1_500,
    });
    expect(effectsFor(held, voice)).toContainEqual({ type: 'timer', ms: 500, event: { type: 'PENDING_EXPIRED' } });
    const optionId = pageOptions(voice, listening.level, listening.categoryIndex, listening.page)[listening.index]?.id;
    const windowId = listenWindowId(listening);
    const atCap = step(held, { type: 'SOUND', windowId, optionId, at: 1_500 }, voice);
    expect(atCap.kind).toBe('possible');
    const late = step(held, { type: 'SOUND', windowId, optionId, at: 1_501 }, voice);
    expect(late).toBe(held);
    const expired = step(held, { type: 'PENDING_EXPIRED', at: 1_501 }, voice);
    expect(expired.kind === 'scan' ? expired.expiredPendingDecisions : 0).toBe(1);
    expect(expired.kind === 'scan' ? expired.boundaryMisses ?? 0 : 0).toBe(0);
    expect(expired.kind === 'scan' ? expired.index : -1).not.toBe(listening.index);
    const stale = step(expired, { type: 'SOUND', windowId, optionId, at: 1_800 }, voice);
    expect(stale).toBe(expired);
    expect(step(expired, { type: 'PENDING_EXPIRED', at: 1_900 }, voice)).toBe(expired);
    expect(step(held, { type: 'STOP' }, voice)).toEqual({ kind: 'stopped' });
  });
});

describe('selectors and the test override', () => {
  it('describes the visible option, progress, and control bar', () => {
    const speaking = categorySpeaking();
    expect(progress(speaking, touch)?.index).toBe(1);
    expect(progress(speaking, touch)?.total).toBeGreaterThan(3);
    expect(controlsFor(speaking)).toMatchObject({
      stop: true,
      somethingElse: true,
      yes: false,
      no: false,
      indicator: 'speaking',
    });
    const confirm = confirmState();
    expect(controlsFor(confirm)).toMatchObject({ yes: true, no: true, stop: true, somethingElse: false });
    expect(announcementFor(confirm, touch, mr['result.line']).text).toContain(readbackLine('काठी'));
    expect(announcementFor(confirm, touch, mr['result.line']).text).toContain(mr['confirm.family']);
    const heard = step(confirmState(caregiverConfirm), { type: 'SOUND' }, caregiverConfirm);
    const heardLine = announcementFor(heard, caregiverConfirm, mr['result.line']).text;
    expect(heardLine).toContain(mr['confirm.family']);
    expect(heardLine).not.toContain(mr['confirm.heard-ha']);
    expect(keyAction('Enter', confirm, false, false)).toBe('ignore');
    expect(keyAction(' ', speaking, false, false)).toBe('select');
    expect(keyAction('Enter', speaking, false, true)).toBe('ignore');
    expect(keyAction('Escape', confirm, true, false)).toBe('stop');
  });

  it('applies mode only when testTiming=1', () => {
    expect(readRunOverride('?mode=touch')).toEqual({ testTiming: false });
    expect(readRunOverride('?testTiming=1&mode=touch')).toEqual({
      testTiming: true,
      clipCapMs: 300,
      listenMs: 2500,
      mode: 'touch',
    });
    expect(readRunOverride('?testTiming=1&cascade=1')).not.toHaveProperty('cascade');
    expect(readRunOverride('?testTiming=1&mode=voice-caregiver-confirm').mode).toBe('voice-caregiver-confirm');
    expect(readRunOverride('?testTiming=1&mode=voice').mode).toBe('voice-caregiver-confirm');
    expect(readRunOverride('?testTiming=1&mode=nope').mode).toBeUndefined();
  });

  it('does not let testTiming or cascade select the required filter', () => {
    const searches = [
      '',
      '?cascade=0',
      '?cascade=1',
      '?testTiming=1',
      '?testTiming=1&mode=voice',
      '?testTiming=1&mode=voice&cascade=0',
      '?testTiming=1&mode=voice&cascade=1',
      '?testTiming=1&mode=voice&audioDebug=1',
      '?audioDebug=1',
      '?micdebug=1',
      '?lab=1',
    ];
    for (const search of searches) {
      expect(readRunOverride(search)).not.toHaveProperty('cascade');
    }
  });
});

function finishSilentPasses(count: number, ctx: FlowContext, start: FlowState): FlowState {
  let state = start;
  let seen = 0;
  for (let guard = 0; guard < 40 && seen < count; guard += 1) {
    if (state.kind !== 'scan') return state;
    const cycle = state.cycle;
    state =
      state.phase === 'speaking'
        ? step(state, { type: 'CLIP_ENDED' }, ctx)
        : step(state, { type: 'LISTEN_TIMEOUT' }, ctx);
    if (state.kind === 'paused') return state;
    if (state.kind === 'scan' && state.cycle !== cycle && state.index === 0) seen += 1;
  }
  return state;
}

function everyState(): FlowState[] {
  const states: FlowState[] = [initialState];
  const prompt = step(initialState, { type: 'START' });
  states.push(prompt, categorySpeaking(), categoryListening(), itemSpeaking());
  const itemListen = step(itemSpeaking(), { type: 'CLIP_ENDED' });
  const possible = step(itemListen, { type: 'TOUCH_SELECT', optionId: 'stick' });
  const readback = step(possible, { type: 'CLIP_ENDED' });
  const confirm = step(readback, { type: 'CLIP_ENDED' });
  const result = step(confirm, { type: 'CONFIRM_YES', source: 'caregiver' });
  states.push(itemListen, possible, readback, confirm, result);
  states.push(step(result, { type: 'CLIP_ENDED' }));
  states.push(step(categorySpeaking(), { type: 'SOMETHING_ELSE' }));
  states.push(step(prompt, { type: 'MIC_ERROR', reason: 'busy' }));
  states.push(step(prompt, { type: 'STOP' }));
  states.push(finishSilentPasses(2, touch, categoryListening()));
  return states;
}

function eventPool(): Event[] {
  const events: Event[] = [
    { type: 'START' },
    { type: 'CLIP_ENDED' },
    { type: 'LISTEN_TIMEOUT' },
    { type: 'SOUND' },
    { type: 'SUSTAINED_NOISE' },
    { type: 'CONFIRM_YES', source: 'touch' },
    { type: 'CONFIRM_YES', source: 'caregiver' },
    { type: 'CONFIRM_YES', source: 'voice' },
    { type: 'CONFIRM_NO', source: 'touch' },
    { type: 'CONFIRM_NO', source: 'caregiver' },
    { type: 'CONFIRM_UNSURE', source: 'caregiver' },
    { type: 'CONFIRM_TIMEOUT' },
    { type: 'CALL_BELL', method: 'voice' },
    { type: 'CALL_BELL', method: 'touch' },
    { type: 'CALL_BELL_STOP' },
    { type: 'SOMETHING_ELSE' },
    { type: 'BACK' },
    { type: 'STOP' },
    { type: 'RESTART' },
    { type: 'MIC_ERROR', reason: 'denied' },
    { type: 'AUDIO_ERROR', reason: 'fetch' },
    { type: 'CAREGIVER_GUESS', itemId: 'stick' },
    { type: 'CAREGIVER_GUESS', itemId: 'missing' },
  ];
  for (const optionId of ['urgent', 'needs', 'else', 'back', 'stick', 'water']) {
    events.push({ type: 'TOUCH_SELECT', optionId });
  }
  return events;
}

function mulberry32(seed: number): () => number {
  let value = seed >>> 0;
  return () => {
    value = (value + 0x6d2b79f5) | 0;
    let mixed = Math.imul(value ^ (value >>> 15), 1 | value);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}
