import { categories } from '../categories';
import { clampCycles } from '../cycles';
import { paginate, rankItems } from '../ranking';
import { mr, type MarathiKey } from '../strings.mr';
import type { CategoryId, Item, ResponseMode, Selection, TodayCard } from '../types';
import type { ClipRefs, FlowCategory, FlowContext, Option } from './events';

export const ELSE_ID = 'else';
export const BACK_ID = 'back';
export const CALL_BELL_ID = 'urgent';
export const BAD_DAY_LISTEN_MS = 4500;

export type FlowCard = Pick<TodayCard, 'id' | 'text' | 'bucket' | 'order' | 'recording'>;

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

export function callBellOption(): Option {
  return {
    kind: 'call-bell',
    id: CALL_BELL_ID,
    labelMr: mr['cat.urgent'],
    clip: { seedClipKey: 'cat.urgent' },
    icon: 'Bell',
    categoryId: 'urgent',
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
  return ctx.rootOptions;
}

export function pageOptions(
  ctx: FlowContext,
  level: 'category' | 'item',
  categoryIndex: number,
  page: number,
): Option[] {
  if (ctx.badDayMode || level === 'category') return categoryPage(ctx);
  return ctx.categories[categoryIndex]?.pages[page] ?? [elseOption()];
}

/** Every scan page. The last option is always दुसरं काही. */
export function allPages(ctx: FlowContext): Option[][] {
  return [categoryPage(ctx), ...ctx.categories.flatMap((category) => category.pages)];
}

function cardOption(card: FlowCard, categoryId: CategoryId, resultClipKey: MarathiKey, icon: string): Option {
  const clip: ClipRefs = {};
  if (card.recording && card.recording.size > 0) clip.recording = card.recording;
  return {
    kind: 'item',
    id: card.id,
    labelMr: card.text,
    clip,
    icon,
    categoryId,
    itemId: card.id,
    resultClipKey,
  };
}

function emptyCategoryPage(categoryId: CategoryId): Option[][] {
  const back = backOption(categoryId);
  return [[
    {
      kind: 'notice',
      id: `empty.${categoryId}`,
      labelMr: mr['empty.category'],
      clip: {},
      icon: 'Ellipsis',
      categoryId,
    },
    { ...back, labelMr: mr['confirm.back'] },
    elseOption(),
  ]];
}

function pagesForCards(cards: readonly FlowCard[], categoryId: CategoryId, resultClipKey: MarathiKey, icon: string): Option[][] {
  if (cards.length === 0) return emptyCategoryPage(categoryId);
  const per = cards.map((card) => cardOption(card, categoryId, resultClipKey, icon));
  return [per.concat([backOption(categoryId), elseOption()])];
}

function heardCards(cards: readonly FlowCard[]): FlowCard[] {
  const heard = cards.filter((card) => card.bucket === 'heard').slice().sort((a, b) => a.order - b.order);
  if (heard.length > 0) return heard;
  return [
    { id: 'heard.starter.morning', text: mr['heard.starter.morning'], bucket: 'heard', order: 0 },
    { id: 'heard.starter.visitor', text: mr['heard.starter.visitor'], bucket: 'heard', order: 1 },
  ];
}

function essentialOption(
  items: readonly Item[],
  seedClipKey: string,
  labelMr: string,
  categoryId: CategoryId,
  icon: string,
  resultClipKey: MarathiKey,
  fallbackId: string,
): Option {
  const found = items.find((item) => !item.archived && (item.seedClipKey === seedClipKey || item.id === seedClipKey));
  if (found) return itemOption(found, resultClipKey);
  return {
    kind: 'item',
    id: fallbackId,
    labelMr,
    clip: { seedClipKey },
    icon,
    categoryId,
    itemId: fallbackId,
    resultClipKey,
  };
}

function badDayOptions(items: readonly Item[]): Option[] {
  return [
    callBellOption(),
    essentialOption(items, 'seed.food.water', mr['seed.food.water'], 'needs', 'GlassWater', 'clip.want', 'bad-day.water'),
    essentialOption(items, 'seed.body.bathroom', mr['seed.body.bathroom'], 'body', 'Bath', 'clip.say', 'bad-day.bathroom'),
    {
      kind: 'item',
      id: 'bad-day.family',
      labelMr: mr['badDay.family'],
      clip: {},
      icon: 'Users',
      categoryId: 'person',
      itemId: 'bad-day.family',
      resultClipKey: 'clip.call',
    },
  ];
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
  todayCards?: readonly FlowCard[];
  badDayMode?: boolean;
}): FlowContext {
  const perPage = Math.max(1, input.itemsPerPage);
  const selections = input.selections ?? [];
  const now = input.now ?? new Date();
  const cards = input.todayCards ?? [];
  const badDayMode = input.badDayMode === true;
  const built: FlowCategory[] = [];
  for (const category of categories) {
    if (category.id === 'urgent') continue;
    let pages: Option[][];
    if (category.id === 'today') {
      const today = cards.filter((card) => card.bucket === 'today').slice().sort((a, b) => a.order - b.order);
      pages = pagesForCards(today, 'today', category.resultClipKey, category.icon);
    } else if (category.id === 'heard') {
      pages = pagesForCards(heardCards(cards), 'heard', category.resultClipKey, category.icon);
    } else {
      const rows = rankItems(
        input.items.filter((item) => item.categoryId === category.id),
        selections,
        now,
      );
      pages = rows.length === 0
        ? emptyCategoryPage(category.id)
        : paginate(rows, perPage).map((slots) =>
            slots.map((slot) => {
              if (slot.kind === 'item') return itemOption(slot.item, category.resultClipKey);
              if (slot.kind === 'back') return backOption(category.id);
              return elseOption();
            }),
          );
    }
    built.push({ option: categoryOption(category), pages });
  }
  const promptClip: ClipRefs = input.promptRecording
    ? { recording: input.promptRecording }
    : { seedClipKey: 'prompt.what' };
  const rootOptions = badDayMode
    ? badDayOptions(input.items)
    : [callBellOption(), ...built.map((category) => category.option), elseOption()];
  return {
    responseMode: input.responseMode,
    cycles: clampCycles(input.cycles),
    itemsPerPage: perPage,
    listenMs: badDayMode ? BAD_DAY_LISTEN_MS : input.listenMs,
    clipCapMs: input.clipCapMs,
    badDayMode,
    rootOptions,
    categories: built,
    promptClip,
    promptLabel: mr['prompt.what'],
  };
}
