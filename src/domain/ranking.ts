import { timeBucket } from './bucket';
import type { CategoryDefinition } from './categories';
import type { Item, Selection, TimeBucket, UiLang } from './types';

const DAY_MS = 24 * 60 * 60 * 1000;
const collator = new Intl.Collator('mr');

export type RankSlot =
  | { kind: 'item'; item: Item }
  | { kind: 'back' }
  | { kind: 'else' };

export function bucketOf(date: Date): TimeBucket {
  return timeBucket(date.getTime());
}

function confirmedFor(itemId: string, selections: readonly Selection[]): Selection[] {
  return selections.filter((row) => row.itemId === itemId && row.outcome === 'confirmed');
}

export function scoreItem(item: Item, selections: readonly Selection[], now: Date): number {
  const bucket = bucketOf(now);
  const confirmed = confirmedFor(item.id, selections);
  const inBucket = confirmed.filter((row) => row.bucket === bucket).length;
  const recent = confirmed.some((row) => {
    const age = now.getTime() - row.at;
    return age >= 0 && age <= DAY_MS;
  });
  return 3 * inBucket + confirmed.length + (recent ? 1 : 0);
}

export function rankItems(items: readonly Item[], selections: readonly Selection[], now: Date): Item[] {
  return items
    .filter((item) => !item.archived)
    .slice()
    .sort((a, b) => {
      const score = scoreItem(b, selections, now) - scoreItem(a, selections, now);
      if (score !== 0) return score;
      if (a.defaultOrder !== b.defaultOrder) return a.defaultOrder - b.defaultOrder;
      return collator.compare(a.labelMr, b.labelMr);
    });
}

export function rankCategories(
  categories: readonly CategoryDefinition[],
  items: readonly Item[],
  selections: readonly Selection[],
  now: Date,
): CategoryDefinition[] {
  return categories
    .filter((category) => items.some((item) => item.categoryId === category.id && !item.archived))
    .slice()
    .sort((a, b) => {
      const score = categoryScore(b, items, selections, now) - categoryScore(a, items, selections, now);
      if (score !== 0) return score;
      return a.defaultOrder - b.defaultOrder;
    });
}

function categoryScore(
  category: CategoryDefinition,
  items: readonly Item[],
  selections: readonly Selection[],
  now: Date,
): number {
  return items
    .filter((item) => item.categoryId === category.id && !item.archived)
    .reduce((sum, item) => sum + scoreItem(item, selections, now), 0);
}

/** Item pages end with मागे, then दुसरं काही last. */
export function paginate(rankedItems: readonly Item[], itemsPerPage: number): RankSlot[][] {
  const size = Math.max(1, itemsPerPage);
  const pages: RankSlot[][] = [];
  for (let start = 0; start < rankedItems.length; start += size) {
    const slots: RankSlot[] = rankedItems.slice(start, start + size).map((item) => ({ kind: 'item', item }));
    slots.push({ kind: 'back' }, { kind: 'else' });
    pages.push(slots);
  }
  return pages;
}

const bucketWord: Record<TimeBucket, string> = {
  morning: 'सकाळी',
  midday: 'दुपारी',
  evening: 'संध्याकाळी',
  night: 'रात्री',
};

const bucketWordEn: Record<TimeBucket, string> = {
  morning: 'In the morning',
  midday: 'In the afternoon',
  evening: 'In the evening',
  night: 'At night',
};

export function whyFirst(item: Item, selections: readonly Selection[], now: Date, lang: UiLang = 'mr'): string {
  const confirmed = confirmedFor(item.id, selections);
  const bucket = bucketOf(now);
  const inBucket = confirmed.filter((row) => row.bucket === bucket).length;
  if (lang === 'en') {
    return `${bucketWordEn[bucket]}: chosen ${inBucket} ${inBucket === 1 ? 'time' : 'times'} · ${confirmed.length} total`;
  }
  return `${bucketWord[bucket]} ${inBucket} वेळा निवडलं · एकूण ${confirmed.length}`;
}
