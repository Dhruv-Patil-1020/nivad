import type { MarathiKey } from './strings.mr';
import { mr } from './strings.mr';
import type { CategoryId, PriorityLayout } from './types';
import { domainOrder } from './domains';

export type CategoryDefinition = {
  id: CategoryId;
  /** Bundled clip whose spoken text is this label. Absent when the label is text-only. */
  clipKey?: MarathiKey;
  /** False when no bundled clip says this exact label. */
  voiced: boolean;
  labelMr: string;
  supportMr?: string;
  labelEn: string;
  icon: string;
  defaultOrder: number;
  resultClipKey: MarathiKey;
  /** Caregivers can store vocabulary here. Household and the daily decision use their own rows. */
  holdsItems: boolean;
};

/**
 * Urgent is the local assistance bell, not one of the six domains.
 * `heard` stays a valid stored id and is shown inside household.
 * `decision` is today's configured question, not a home-grid domain.
 */
export const categories: readonly CategoryDefinition[] = [
  {
    id: 'urgent',
    voiced: true,
    labelMr: mr['cat.urgent'],
    labelEn: 'Call bell',
    icon: 'Bell',
    defaultOrder: 0,
    resultClipKey: 'clip.say',
    holdsItems: false,
  },
  {
    id: 'person',
    clipKey: 'domain.people',
    voiced: true,
    labelMr: mr['domain.people'],
    supportMr: mr['domain.people.support'],
    labelEn: 'My people',
    icon: 'Users',
    defaultOrder: 1,
    resultClipKey: 'clip.call',
    holdsItems: true,
  },
  {
    id: 'activities',
    clipKey: 'domain.activities',
    voiced: true,
    labelMr: mr['domain.activities'],
    supportMr: mr['domain.activities.support'],
    labelEn: 'What I want to do',
    icon: 'Sun',
    defaultOrder: 2,
    resultClipKey: 'clip.want',
    holdsItems: true,
  },
  {
    id: 'body',
    clipKey: 'domain.feelings',
    voiced: true,
    labelMr: mr['domain.feelings'],
    supportMr: mr['domain.feelings.support'],
    labelEn: 'How I feel',
    icon: 'Bed',
    defaultOrder: 3,
    resultClipKey: 'clip.say',
    holdsItems: true,
  },
  {
    id: 'today',
    clipKey: 'domain.household',
    voiced: true,
    labelMr: mr['domain.household'],
    supportMr: mr['domain.household.support'],
    labelEn: 'Household',
    icon: 'Coffee',
    defaultOrder: 4,
    resultClipKey: 'clip.want',
    holdsItems: false,
  },
  {
    id: 'needs',
    clipKey: 'domain.needs',
    voiced: true,
    labelMr: mr['domain.needs'],
    supportMr: mr['domain.needs.support'],
    labelEn: 'My needs',
    icon: 'Hand',
    defaultOrder: 5,
    resultClipKey: 'clip.want',
    holdsItems: true,
  },
  {
    id: 'say',
    clipKey: 'domain.say',
    voiced: true,
    labelMr: mr['domain.say'],
    supportMr: mr['domain.say.support'],
    labelEn: 'Something to say',
    icon: 'Ellipsis',
    defaultOrder: 6,
    resultClipKey: 'clip.say',
    holdsItems: true,
  },
  {
    id: 'decision',
    clipKey: 'decision.prompt',
    voiced: true,
    labelMr: mr['decision.prompt'],
    supportMr: mr['decision.section'],
    labelEn: 'Today decision',
    icon: 'Sun',
    defaultOrder: 7,
    resultClipKey: 'clip.want',
    holdsItems: false,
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

const legacyHeard = 'heard';

export function isCategoryId(value: string): value is CategoryId {
  return value === legacyHeard || categories.some((category) => category.id === value);
}

export function categoryById(id: CategoryId): CategoryDefinition {
  if (id === 'heard') {
    const household = categories.find((category) => category.id === 'today');
    if (household) return household;
  }
  const found = categories.find((category) => category.id === id);
  if (!found) throw new Error(`Unknown category ${id}`);
  return found;
}

export function orderedDomainCategories(layout: PriorityLayout | undefined): CategoryDefinition[] {
  return domainOrder(layout).map((id) => categoryById(id));
}
