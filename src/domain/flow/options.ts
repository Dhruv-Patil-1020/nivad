import { categoryById, orderedDomainCategories, type CategoryDefinition } from '../categories';
import { clampCycles } from '../cycles';
import { displayCategory, displayOrder, isListedItem } from '../domains';
import { displayDecisionChoice, displayItemLabel } from '../i18n';
import { blobWithMime, recordingIsCurrent } from '../recordingBind';
import { paginate, rankItems } from '../ranking';
import { en } from '../strings.en';
import { mr, type MarathiKey } from '../strings.mr';
import type { CategoryId, DailyDecision, Item, PriorityLayout, ResponseMode, Selection, TodayCard } from '../types';
import type { ClipRefs, FlowCategory, FlowContext, Option } from './events';

export const ELSE_ID = 'else';
export const BACK_ID = 'back';
export const CALL_BELL_ID = 'urgent';
export const BAD_DAY_LISTEN_MS = 4500;

export type FlowCard = Pick<
  TodayCard,
  'id' | 'text' | 'bucket' | 'order' | 'recording' | 'recordingMime' | 'recordedText' | 'recordingReview'
>;

export function elseOption(): Option {
  return {
    kind: 'else',
    id: ELSE_ID,
    labelMr: mr['cat.else'],
    labelEn: en['cat.else'],
    clip: { seedClipKey: 'cat.else' },
    icon: 'Ellipsis',
  };
}

export function backOption(categoryId: CategoryId): Option {
  return {
    kind: 'back',
    id: BACK_ID,
    labelMr: mr['nav.back'],
    labelEn: en['nav.back'],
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
    labelEn: en['cat.urgent'],
    clip: { seedClipKey: 'cat.urgent' },
    icon: 'Bell',
    categoryId: 'urgent',
  };
}

function categoryOption(category: ReturnType<typeof categoryById>): Option {
  return {
    kind: 'category',
    id: category.id,
    labelMr: category.labelMr,
    labelEn: category.labelEn,
    clip: category.clipKey
      ? { seedClipKey: category.clipKey }
      : category.voiced
        ? { seedClipKey: `cat.${category.id}` }
        : {},
    icon: category.icon,
    categoryId: category.id,
    resultClipKey: category.resultClipKey,
  };
}

function itemOption(item: Item, resultClipKey: MarathiKey): Option {
  const clip: ClipRefs = {};
  if (
    recordingIsCurrent({
      text: item.labelMr,
      recording: item.recording,
      recordedText: item.recordedText,
      recordingReview: item.recordingReview,
    }) &&
    item.recording
  ) {
    clip.recording = blobWithMime(item.recording, item.recordingMime);
  }
  if (item.seedClipKey && (!item.seedClipKey.startsWith('seed.') || mr[item.seedClipKey as MarathiKey] === item.labelMr)) clip.seedClipKey = item.seedClipKey;
  const option: Option = {
    kind: 'item',
    id: item.id,
    labelMr: item.labelMr,
    labelEn: displayItemLabel(item, 'en'),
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
  if (
    recordingIsCurrent({
      text: card.text,
      recording: card.recording,
      recordedText: card.recordedText,
      recordingReview: card.recordingReview,
    }) &&
    card.recording
  ) {
    clip.recording = blobWithMime(card.recording, card.recordingMime);
  }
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
    { ...back, labelMr: mr['confirm.back'], labelEn: en['confirm.back'] },
    elseOption(),
  ]];
}

function heardCards(cards: readonly FlowCard[]): FlowCard[] {
  return cards.filter((card) => card.bucket === 'heard').slice().sort((a, b) => a.order - b.order);
}

function essentialOption(
  items: readonly Item[],
  seedClipKey: string,
  labelMr: string,
  labelEn: string,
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
    labelEn,
    clip: { seedClipKey },
    icon,
    categoryId,
    itemId: fallbackId,
    resultClipKey,
  };
}

/**
 * Touch-only until a clip exists whose spoken words name the family.
 * `clip_call` says यांना बोलवा and is not that phrase, so it is not reused.
 */
export function badDayFamilyOption(): Option {
  return {
    kind: 'item',
    id: 'bad-day.family',
    labelMr: mr['badDay.family'],
    labelEn: en['badDay.family'],
    clip: {},
    icon: 'Users',
    categoryId: 'person',
    itemId: 'bad-day.family',
    resultClipKey: 'clip.want',
  };
}

/** Recorded today-cards lead. Phrases filed under this topic stay after them. */
function storyTopicPages(
  category: CategoryDefinition,
  cards: readonly FlowCard[],
  items: readonly Item[],
  retired: readonly string[],
  selections: readonly Selection[],
  now: Date,
  onePage: boolean,
  perPage: number,
): Option[][] {
  const stories = cards
    .filter((card) => card.bucket === 'today')
    .slice()
    .sort((a, b) => a.order - b.order)
    .map((card) => cardOption(card, category.id, category.resultClipKey, category.icon));
  const saved = scanItems(category.id, items, retired, selections, now).map((item) =>
    itemOption(item, category.resultClipKey),
  );
  const options = [...stories, ...saved];
  if (options.length === 0) return emptyCategoryPage(category.id);
  const size = onePage ? options.length : Math.max(1, perPage);
  const pages: Option[][] = [];
  for (let start = 0; start < options.length; start += size) {
    pages.push([...options.slice(start, start + size), backOption(category.id), elseOption()]);
  }
  return pages;
}

function badDayOptions(items: readonly Item[]): Option[] {
  return [
    essentialOption(items, 'seed.food.water', mr['seed.food.water'], en['seed.food.water'], 'needs', 'GlassWater', 'clip.want', 'bad-day.water'),
    essentialOption(items, 'seed.body.bathroom', mr['seed.body.bathroom'], en['seed.body.bathroom'], 'body', 'Bath', 'clip.say', 'bad-day.bathroom'),
  ];
}

const TALK_GRANDSON = 'seed.person.talk-grandson';

function rowsFor(categoryId: CategoryId, items: readonly Item[], retired: readonly string[]): Item[] {
  const rows = items
    .filter((item) => isListedItem(item) && displayCategory(item) === categoryId)
    .map((item) => ({ ...item, defaultOrder: displayOrder(item) }));
  if (categoryId === 'person' && !retired.includes(TALK_GRANDSON) && !rows.some((item) => item.id === TALK_GRANDSON)) {
    rows.push({
      id: TALK_GRANDSON,
      categoryId: 'person',
      labelMr: mr['seed.person.talk-grandson'],
      icon: 'Users',
      defaultOrder: -1,
      archived: false,
      createdAt: 0,
      updatedAt: 0,
    });
  }
  return rows;
}

/** A saved `sortOrder` is the scan order. Untouched categories still follow confirm counts. */
function scanItems(
  categoryId: CategoryId,
  items: readonly Item[],
  retired: readonly string[],
  selections: readonly Selection[],
  now: Date,
): Item[] {
  const rows = rowsFor(categoryId, items, retired);
  const saved = rows.some((item) => typeof item.sortOrder === 'number' && Number.isFinite(item.sortOrder));
  if (!saved) return rankItems(rows, selections, now);
  return rows
    .filter((item) => !item.archived)
    .slice()
    .sort((a, b) => displayOrder(a) - displayOrder(b) || a.labelMr.localeCompare(b.labelMr, 'mr'));
}

function decisionPages(decision: DailyDecision): Option[][] {
  const choices: Option[] = decision.choices.slice(0, 4).map((choice) => {
    const clip: ClipRefs = {};
    if (choice.seedClipKey && mr[choice.seedClipKey as MarathiKey] === choice.text) clip.seedClipKey = choice.seedClipKey;
    return {
      kind: 'item',
      id: choice.id,
      labelMr: choice.text,
      labelEn: displayDecisionChoice(choice, 'en'),
      clip,
      icon: 'Sun',
      categoryId: 'decision',
      itemId: choice.id,
      resultClipKey: 'clip.want',
    };
  });
  return [[
    ...choices,
    {
      ...elseOption(),
      id: 'decision.none',
      labelMr: mr['decision.none'],
      labelEn: en['decision.none'],
      clip: { seedClipKey: 'decision.none' },
    },
  ]];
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
  priorityLayout?: PriorityLayout;
  decision?: DailyDecision;
  retiredSeedIds?: readonly string[];
}): FlowContext {
  const perPage = Math.max(1, input.itemsPerPage);
  const onePage = input.responseMode !== 'voice' && input.responseMode !== 'voice-caregiver-confirm';
  const selections = input.selections ?? [];
  const now = input.now ?? new Date();
  const cards = input.todayCards ?? [];
  const badDayMode = input.badDayMode === true;
  const retired = input.retiredSeedIds ?? [];
  const built: FlowCategory[] = [];
  for (const category of orderedDomainCategories(input.priorityLayout)) {
    let pages: Option[][];
    if (category.id === 'today') {
      const stories = [
        ...cards.filter((card) => card.bucket === 'today').slice().sort((a, b) => a.order - b.order),
        ...heardCards(cards),
      ];
      const builtIns = scanItems('today', input.items, retired, selections, now)
        .map((item) => itemOption(item, category.resultClipKey));
      const storyOptions = stories.map((card) => cardOption(card, 'today', category.resultClipKey, category.icon));
      pages = builtIns.length === 0 && storyOptions.length === 0
        ? emptyCategoryPage('today')
        : [[...builtIns, ...storyOptions, backOption('today'), elseOption()]];
    } else if (category.id === 'say') {
      pages = storyTopicPages(category, cards, input.items, retired, selections, now, onePage, perPage);
    } else {
      const rows = scanItems(category.id, input.items, retired, selections, now);
      const size = onePage ? Math.max(rows.length, 1) : perPage;
      pages = rows.length === 0
        ? emptyCategoryPage(category.id)
        : paginate(rows, size).map((slots) =>
            slots.map((slot) => {
              if (slot.kind === 'item') return itemOption(slot.item, category.resultClipKey);
              if (slot.kind === 'back') return backOption(category.id);
              return elseOption();
            }),
          );
    }
    built.push({ option: categoryOption(category), pages });
  }
  const domainCategories = built.slice();
  if (input.decision && input.decision.choices.length >= 2) {
    built.push({ option: categoryOption(categoryById('decision')), pages: decisionPages(input.decision) });
  }
  const promptClip: ClipRefs = input.promptRecording
    ? { recording: input.promptRecording }
    : { seedClipKey: 'prompt.what' };
  const rootOptions = badDayMode
    ? badDayOptions(input.items)
    : [...domainCategories.map((category) => category.option), elseOption()];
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
    promptLabelEn: en['prompt.what'],
    ...(badDayMode ? { unvoiced: [badDayFamilyOption()] } : {}),
  };
}
