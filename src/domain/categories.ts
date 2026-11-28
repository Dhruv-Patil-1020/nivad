import type { MarathiKey } from './strings.mr';
import { mr } from './strings.mr';
import type { CategoryId } from './types';

export type CategoryDefinition = {
  id: CategoryId;
  labelMr: string;
  labelEn: string;
  icon: string;
  defaultOrder: number;
  resultClipKey: MarathiKey;
};

/** Tie order from the blueprint: use, food, body, person. */
export const categories: readonly CategoryDefinition[] = [
  {
    id: 'use',
    labelMr: mr['cat.use'],
    labelEn: 'Things to use',
    icon: 'Hand',
    defaultOrder: 0,
    resultClipKey: 'clip.want',
  },
  {
    id: 'food',
    labelMr: mr['cat.food'],
    labelEn: 'Food and drink',
    icon: 'Utensils',
    defaultOrder: 1,
    resultClipKey: 'clip.want',
  },
  {
    id: 'body',
    labelMr: mr['cat.body'],
    labelEn: 'Body and comfort',
    icon: 'Bed',
    defaultOrder: 2,
    resultClipKey: 'clip.say',
  },
  {
    id: 'person',
    labelMr: mr['cat.person'],
    labelEn: 'A person',
    icon: 'Users',
    defaultOrder: 3,
    resultClipKey: 'clip.call',
  },
];

/**
 * "दुसरं काही" moves to the next page or the something-else panel.
 * It is not a CategoryId and is never stored on an item.
 */
export const somethingElseOption = {
  id: 'else',
  labelMr: mr['cat.else'],
  icon: 'Ellipsis',
} as const;

export function isCategoryId(value: string): value is CategoryId {
  return categories.some((category) => category.id === value);
}

export function categoryById(id: CategoryId): CategoryDefinition {
  const found = categories.find((category) => category.id === id);
  if (!found) {
    throw new Error(`Unknown category ${id}`);
  }
  return found;
}
