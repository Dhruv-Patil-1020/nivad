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

export function domainOrder(layout: PriorityLayout | undefined): readonly CategoryId[] {
  return layout === 'needs' ? needsOrder : preferenceOrder;
}

/**
 * Where an item appears. Seed ids are mapped by the phrase they already are.
 * User-created rows keep their stored category. Legacy `heard` rows sit with household.
 */
export function displayCategory(item: Pick<Item, 'id' | 'categoryId'>): CategoryId {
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

/** Moved-in essentials stay after the rows that already lived in that category. */
export function displayOrder(item: Pick<Item, 'id' | 'categoryId' | 'defaultOrder'>): number {
  if (item.categoryId === displayCategory(item)) return item.defaultOrder;
  return 100 + item.defaultOrder;
}
