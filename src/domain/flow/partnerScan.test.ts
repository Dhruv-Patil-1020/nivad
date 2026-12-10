import { describe, expect, it } from 'vitest';
import { mr } from '../strings.mr';
import { buildFlowContext } from './options';
import { effectsFor, initialState, reduce } from './machine';
import { currentOption } from './selectors';
import type { FlowContext, FlowState } from './events';

function partnerContext(): FlowContext {
  return buildFlowContext({
    items: [
      {
        id: 'stick',
        categoryId: 'needs',
        labelMr: 'काठी',
        defaultOrder: 0,
        archived: false,
        createdAt: 0,
        updatedAt: 0,
        seedClipKey: 'seed.use.stick',
      },
    ],
    responseMode: 'partner',
    cycles: 2,
    itemsPerPage: 4,
    listenMs: 2500,
    decision: {
      prompt: mr['decision.prompt'],
      choices: [
        { id: 'decision.radio', text: 'रेडिओ', seedClipKey: 'seed.use.radio' },
        { id: 'decision.sleep', text: 'झोपायचंय', seedClipKey: 'seed.body.sleep' },
      ],
    },
  });
}

function scan(ctx: FlowContext): FlowState {
  return reduce(reduce(initialState, { type: 'START' }, ctx), { type: 'CLIP_ENDED' }, ctx);
}

describe('partner-assisted scan', () => {
  it('does not arm the microphone or advance on a listen deadline', () => {
    const ctx = partnerContext();
    const speaking = scan(ctx);
    expect(speaking.kind).toBe('scan');
    expect(effectsFor(speaking, ctx).some((effect) => effect.type === 'armMic')).toBe(false);
    const listening = reduce(speaking, { type: 'CLIP_ENDED' }, ctx);
    expect(effectsFor(listening, ctx)).not.toContainEqual(
      expect.objectContaining({ type: 'timer', event: { type: 'LISTEN_TIMEOUT' } }),
    );
    expect(reduce(listening, { type: 'LISTEN_TIMEOUT' }, ctx)).toBe(listening);
    expect(reduce(listening, { type: 'SOUND', optionId: currentOption(listening, ctx)?.id }, ctx)).toBe(listening);
  });

  it('registers only the option on screen and ignores a stale id', () => {
    const ctx = partnerContext();
    const listening = reduce(scan(ctx), { type: 'CLIP_ENDED' }, ctx);
    expect(currentOption(listening, ctx)?.id).toBe('person');
    expect(reduce(listening, { type: 'PARTNER_REGISTER', optionId: 'needs' }, ctx)).toBe(listening);
    const opened = reduce(
      reduce(initialState, { type: 'START' }, ctx),
      { type: 'OPEN_CATEGORY', categoryId: 'needs' },
      ctx,
    );
    expect(currentOption(opened, ctx)?.labelMr).toBe('काठी');
    const registered = reduce(opened, { type: 'PARTNER_REGISTER', optionId: 'stick' }, ctx);
    expect(registered.kind).toBe('possible');
    if (registered.kind !== 'possible') return;
    expect(registered.source).toBe('partner');
    const confirmed = reduce(
      reduce(reduce(registered, { type: 'CLIP_ENDED' }, ctx), { type: 'CLIP_ENDED' }, ctx),
      { type: 'CONFIRM_YES', source: 'caregiver' },
      ctx,
    );
    expect(confirmed.kind).toBe('result');
    if (confirmed.kind === 'result') expect(confirmed.pendingLog?.method).toBe('partner');
    expect(reduce(opened, { type: 'STOP' }, ctx).kind).toBe('stopped');
  });

  it('steps through every item before wrapping, without a four-item page', () => {
    const items = [0, 1, 2, 3, 4, 5].map((order) => ({
      id: `n${order}`,
      categoryId: 'needs' as const,
      labelMr: `वस्तू ${order}`,
      defaultOrder: order,
      archived: false as const,
      createdAt: 0,
      updatedAt: 0,
      seedClipKey: 'seed.use.stick',
    }));
    const ctx = buildFlowContext({
      items,
      responseMode: 'partner',
      cycles: 2,
      itemsPerPage: 4,
      listenMs: 2500,
    });
    const needs = ctx.categories.find((category) => category.option.id === 'needs');
    expect(needs?.pages).toHaveLength(1);
    expect(needs?.pages[0]?.filter((option) => option.kind === 'item')).toHaveLength(6);
    let state = reduce(
      reduce(initialState, { type: 'START' }, ctx),
      { type: 'OPEN_CATEGORY', categoryId: 'needs' },
      ctx,
    );
    const seen: string[] = [];
    for (let step = 0; step < 6; step += 1) {
      seen.push(currentOption(state, ctx)?.labelMr ?? '');
      const id = currentOption(state, ctx)?.id ?? '';
      state = reduce(state, { type: 'PARTNER_NEXT', optionId: id }, ctx);
    }
    expect(seen).toEqual(['वस्तू 0', 'वस्तू 1', 'वस्तू 2', 'वस्तू 3', 'वस्तू 4', 'वस्तू 5']);
    expect(currentOption(state, ctx)?.kind).toBe('back');
  });

  it('does not confirm none, rejection, or uncertainty for the daily decision', () => {
    const ctx = partnerContext();
    const opened = reduce(
      reduce(initialState, { type: 'START' }, ctx),
      { type: 'OPEN_CATEGORY', categoryId: 'decision' },
      ctx,
    );
    expect(opened.kind).toBe('scan');
    if (opened.kind !== 'scan') return;
    const labels = ctx.categories[opened.categoryIndex]?.pages[0]?.map((option) => option.labelMr);
    expect(labels).toEqual(['रेडिओ', 'झोपायचंय', mr['decision.none']]);
    let state: FlowState = opened;
    const none = ctx.categories[opened.categoryIndex]?.pages[0]?.find((option) => option.id === 'decision.none');
    while (state.kind === 'scan' && currentOption(state, ctx)?.id !== none?.id) {
      const id = currentOption(state, ctx)?.id ?? '';
      state = reduce(state, { type: 'PARTNER_NEXT', optionId: id }, ctx);
    }
    const left = reduce(state, { type: 'PARTNER_REGISTER', optionId: 'decision.none' }, ctx);
    expect(left.kind).not.toBe('result');
    expect(left.kind).not.toBe('confirm');
    const item = reduce(opened, { type: 'PARTNER_REGISTER', optionId: 'decision.radio' }, ctx);
    const readback = reduce(reduce(item, { type: 'CLIP_ENDED' }, ctx), { type: 'CLIP_ENDED' }, ctx);
    expect(reduce(readback, { type: 'CONFIRM_NO', source: 'caregiver' }, ctx).kind).not.toBe('result');
    expect(reduce(readback, { type: 'CONFIRM_UNSURE', source: 'caregiver' }, ctx).kind).not.toBe('result');
    expect(reduce(readback, { type: 'STOP' }, ctx).kind).toBe('stopped');
  });
});
