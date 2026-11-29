import { categories } from '../categories';
import { paginate, rankCategories, rankItems } from '../ranking';
import { mr, type MarathiKey } from '../strings.mr';
import type { CategoryId, Item, ResponseMode, Selection } from '../types';
import type { ClipRefs, FlowCategory, FlowContext, Option } from './events';

export const ELSE_ID = 'else';
export const BACK_ID = 'back';

export function elseOption(): Option {
  return {
    kind: 'else',
    id: ELSE_ID,
    labelMr: mr['cat.else'],
    clip: { seedClipKey: 'cat.else' },
    icon: 'Ellipsis',
  };
}

export function backOption(categoryId: CategoryId): Option {
  return {
    kind: 'back',
    id: BACK_ID,
    labelMr: mr['nav.back'],
    clip: { seedClipKey: 'nav.back' },
    icon: 'ArrowLeft',
    categoryId,
  };
}

function categoryOption(category: (typeof categories)[number]): Option {
  return {
    kind: 'category',
    id: category.id,
    labelMr: category.labelMr,
    clip: { seedClipKey: `cat.${category.id}` },
    icon: category.icon,
    categoryId: category.id,
    resultClipKey: category.resultClipKey,
  };
}

function itemOption(item: Item, resultClipKey: MarathiKey): Option {
  const clip: ClipRefs = {};
  if (item.recording) clip.recording = item.recording;
  if (item.seedClipKey) clip.seedClipKey = item.seedClipKey;
  const option: Option = {
    kind: 'item',
    id: item.id,
    labelMr: item.labelMr,
    clip,
    icon: item.icon,
    categoryId: item.categoryId,
    itemId: item.id,
    resultClipKey,
  };
  if (item.photo) option.photo = { kind: 'blob', blob: item.photo };
  else if (item.seedPhotoUrl) option.photo = { kind: 'url', url: item.seedPhotoUrl };
  return option;
}

export function categoryPage(ctx: FlowContext): Option[] {
  return [...ctx.categories.map((category) => category.option), elseOption()];
}

export function pageOptions(
  ctx: FlowContext,
  level: 'category' | 'item',
  categoryIndex: number,
  page: number,
): Option[] {
  if (level === 'category') return categoryPage(ctx);
  return ctx.categories[categoryIndex]?.pages[page] ?? [elseOption()];
}

/** Every scan page. The last option is always दुसरं काही. */
export function allPages(ctx: FlowContext): Option[][] {
  return [categoryPage(ctx), ...ctx.categories.flatMap((category) => category.pages)];
}

export function buildFlowContext(input: {
  items: readonly Item[];
  selections?: readonly Selection[];
  now?: Date;
  responseMode: ResponseMode;
  cycles: number;
  itemsPerPage: number;
  listenMs: number;
  clipCapMs?: number;
  promptRecording?: Blob;
}): FlowContext {
  const perPage = Math.max(1, input.itemsPerPage);
  const selections = input.selections ?? [];
  const now = input.now ?? new Date();
  const built: FlowCategory[] = [];
  for (const category of rankCategories(categories, input.items, selections, now)) {
    const rows = rankItems(
      input.items.filter((item) => item.categoryId === category.id),
      selections,
      now,
    );
    if (rows.length === 0) continue;
    const pages = paginate(rows, perPage).map((slots) =>
      slots.map((slot) => {
        if (slot.kind === 'item') return itemOption(slot.item, category.resultClipKey);
        if (slot.kind === 'back') return backOption(category.id);
        return elseOption();
      }),
    );
    built.push({ option: categoryOption(category), pages });
  }
  const promptClip: ClipRefs = input.promptRecording
    ? { recording: input.promptRecording }
    : { seedClipKey: 'prompt.what' };
  return {
    responseMode: input.responseMode,
    cycles: Math.max(1, input.cycles),
    itemsPerPage: perPage,
    listenMs: input.listenMs,
    clipCapMs: input.clipCapMs,
    categories: built,
    promptClip,
    promptLabel: mr['prompt.what'],
  };
}
