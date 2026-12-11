import type { CategoryId, Item, PriorityLayout } from './types';

/** Six user-facing domains. Stored category ids stay compatible with Dexie v3. */
export const preferenceOrder = ['person', 'activities', 'body', 'today', 'needs', 'say'] as const satisfies readonly CategoryId[];

export const needsOrder = ['needs', 'body', 'person', 'activities', 'today', 'say'] as const satisfies readonly CategoryId[];

const activitySeeds = new Set(['seed.use.radio', 'seed.use.remote', 'seed.use.phone', 'seed.body.sleep']);
const feelingSeeds = new Set(['seed.body.hurts', 'seed.body.cold', 'seed.body.hot']);
const needSeeds = new Set([
  'seed.use.stick',
  'seed.use.specs',
  'seed.food.water',
  'seed.food.tea',
  'seed.food.meal',
  'seed.food.fruit',
  'seed.body.bathroom',
  'seed.body.turn',
]);
const concealedIds = new Set(['seed.person.son', 'seed.person.grandson']);

/** Bare one-word duplicates stay in Dexie for old history. They are not offered again. */
export function isListedItem(item: Pick<Item, 'id'>): boolean {
  return !concealedIds.has(item.id);
}

const leadOrder: Record<string, number> = {
  'seed.home.talk-son': 0,
  'seed.home.talk-daughter': 1,
  'seed.person.daughter-in-law': 2,
  'seed.home.sit-with-me': 3,
  'seed.person.talk-grandson': 4,
  'seed.person.doctor': 5,
  'seed.home.veranda': 0,
  'seed.use.radio': 1,
  'seed.home.newspaper': 2,
  'seed.body.sleep': 3,
  'seed.use.remote': 4,
  'seed.use.phone': 5,
  'seed.home.fan': 0,
  'seed.home.light': 1,
  'seed.home.heater': 2,
  'seed.home.tv-quiet': 3,
  'seed.home.evening-snack': 4,
  'seed.use.stick': 0,
  'seed.use.specs': 1,
  'seed.home.handkerchief': 2,
  'seed.home.shawl': 3,
  'seed.home.medicine': 4,
  'seed.food.water': 5,
  'seed.food.tea': 6,
  'seed.food.meal': 7,
  'seed.food.fruit': 8,
  'seed.body.bathroom': 9,
  'seed.body.turn': 10,
  'seed.home.uneasy': 0,
  'seed.home.headache': 1,
  'seed.body.cold': 2,
  'seed.body.hot': 3,
  'seed.body.hurts': 4,
};

export function domainOrder(layout: PriorityLayout | undefined): readonly CategoryId[] {
  return layout === 'needs' ? needsOrder : preferenceOrder;
}

/**
 * Where an item appears. Seed ids are mapped by the phrase they already are.
 * User-created rows keep their stored category. Legacy `heard` rows sit with household.
 */
export function displayCategory(item: Pick<Item, 'id' | 'categoryId'>): CategoryId {
  if (item.id === 'seed.home.evening-snack') return 'today';
  if (activitySeeds.has(item.id)) return 'activities';
  if (feelingSeeds.has(item.id)) return 'body';
  if (needSeeds.has(item.id)) return 'needs';
  if (item.categoryId === 'person') return 'person';
  if (item.categoryId === 'activities') return 'activities';
  if (item.categoryId === 'body') return 'body';
  if (item.categoryId === 'needs') return 'needs';
  if (item.categoryId === 'say') return 'say';
  if (item.categoryId === 'today' || item.categoryId === 'heard') return 'today';
  if (item.categoryId === 'decision') return 'decision';
  return 'needs';
}

/** Caregiver `sortOrder` wins. Otherwise the lead list, then the stored seed order. */
export function displayOrder(item: Pick<Item, 'id' | 'categoryId' | 'defaultOrder' | 'sortOrder'>): number {
  if (typeof item.sortOrder === 'number' && Number.isFinite(item.sortOrder)) return item.sortOrder;
  const lead = leadOrder[item.id];
  if (lead !== undefined) return lead;
  if (item.categoryId === displayCategory(item)) return item.defaultOrder;
  return 100 + item.defaultOrder;
}
