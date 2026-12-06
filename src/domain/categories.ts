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
  /** Caregivers can store belongings here. आज and काही ऐकलं का? use today cards. */
  holdsItems: boolean;
};

/** Topic order: urgent, then आज, then the rest. Scan does not reshuffle this. */
export const categories: readonly CategoryDefinition[] = [
  {
    id: 'urgent',
    labelMr: mr['cat.urgent'],
    labelEn: 'Call bell',
    icon: 'Bell',
    defaultOrder: 0,
    resultClipKey: 'clip.say',
    holdsItems: false,
  },
  {
    id: 'today',
    labelMr: mr['cat.today'],
    labelEn: 'Today',
    icon: 'Sun',
    defaultOrder: 1,
    resultClipKey: 'clip.want',
    holdsItems: false,
  },
  {
    id: 'heard',
    labelMr: mr['cat.heard'],
    labelEn: 'Something I heard',
    icon: 'Ear',
    defaultOrder: 2,
    resultClipKey: 'clip.say',
    holdsItems: false,
  },
  {
    id: 'body',
    labelMr: mr['cat.body'],
    labelEn: 'Body',
    icon: 'Bed',
    defaultOrder: 3,
    resultClipKey: 'clip.say',
    holdsItems: true,
  },
  {
    id: 'needs',
    labelMr: mr['cat.needs'],
    labelEn: 'Needs',
    icon: 'Hand',
    defaultOrder: 4,
    resultClipKey: 'clip.want',
    holdsItems: true,
  },
  {
    id: 'person',
    labelMr: mr['cat.person'],
    labelEn: 'A person',
    icon: 'Users',
    defaultOrder: 5,
    resultClipKey: 'clip.call',
    holdsItems: true,
  },
];

export const itemCategories = categories.filter((category) => category.holdsItems);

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
