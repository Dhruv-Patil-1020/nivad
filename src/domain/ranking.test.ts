import { describe, expect, it } from 'vitest';
import { categories } from './categories';
import { buildFlowContext } from './flow/options';
import { buildSeedItems } from './seed';
import { bucketOf, paginate, rankCategories, rankItems, scoreItem, whyFirst } from './ranking';
import type { Item, Selection } from './types';

function item(patch: Pick<Item, 'id' | 'labelMr' | 'categoryId' | 'defaultOrder'>): Item {
  return {
    ...patch,
    archived: false,
    createdAt: 0,
    updatedAt: 0,
  };
}

function confirmed(itemId: string, at: Date, bucket: Selection['bucket']): Selection {
  return {
    id: `${itemId}-${at.getTime()}`,
    itemId,
    categoryId: 'needs',
    at: at.getTime(),
    bucket,
    outcome: 'confirmed',
    method: 'touch',
  };
}

const morning = new Date(2026, 0, 15, 7, 30);

describe('ranking', () => {
  it('splits the day at 05:00, 11:00, 16:00, and 21:00', () => {
    const day = (hour: number, minute: number) => new Date(2026, 0, 15, hour, minute);
    expect(bucketOf(day(4, 59))).toBe('night');
    expect(bucketOf(day(5, 0))).toBe('morning');
    expect(bucketOf(day(10, 59))).toBe('morning');
    expect(bucketOf(day(11, 0))).toBe('midday');
    expect(bucketOf(day(15, 59))).toBe('midday');
    expect(bucketOf(day(16, 0))).toBe('evening');
    expect(bucketOf(day(20, 59))).toBe('evening');
    expect(bucketOf(day(21, 0))).toBe('night');
  });

  it('scores 3 per bucket confirm, 1 per confirm, and 1 if any confirm is within 24 h', () => {
    const tea = item({ id: 'tea', labelMr: 'चहा', categoryId: 'needs', defaultOrder: 1 });
    const recent = [
      confirmed('tea', new Date(2026, 0, 15, 7, 0), 'morning'),
      confirmed('tea', new Date(2026, 0, 15, 7, 10), 'morning'),
      confirmed('tea', new Date(2026, 0, 14, 20, 0), 'evening'),
    ];
    expect(scoreItem(tea, recent, morning)).toBe(3 * 2 + 3 + 1);
    const old = [
      confirmed('tea', new Date(2026, 0, 10, 7, 0), 'morning'),
      confirmed('tea', new Date(2026, 0, 10, 8, 0), 'morning'),
    ];
    expect(scoreItem(tea, old, morning)).toBe(3 * 2 + 2);
  });

  it('ignores rejected and unconfirmed selections', () => {
    const tea = item({ id: 'tea', labelMr: 'चहा', categoryId: 'needs', defaultOrder: 1 });
    const water = item({ id: 'water', labelMr: 'पाणी', categoryId: 'needs', defaultOrder: 0 });
    const rows: Selection[] = [
      { ...confirmed('tea', morning, 'morning'), outcome: 'rejected' },
      { ...confirmed('tea', morning, 'morning'), outcome: 'unconfirmed-timeout' },
      confirmed('water', morning, 'morning'),
    ];
    expect(scoreItem(tea, rows, morning)).toBe(0);
    expect(rankItems([tea, water], rows, morning)[0]?.id).toBe('water');
  });

  it('breaks ties by defaultOrder, then Marathi collation', () => {
    const later = item({ id: 'b', labelMr: 'ब', categoryId: 'needs', defaultOrder: 2 });
    const earlier = item({ id: 'a', labelMr: 'अ', categoryId: 'needs', defaultOrder: 0 });
    expect(rankItems([later, earlier], [], morning).map((row) => row.id)).toEqual(['a', 'b']);
    const sameOrder = [
      item({ id: 'second', labelMr: 'चष्मा', categoryId: 'needs', defaultOrder: 1 }),
      item({ id: 'first', labelMr: 'काठी', categoryId: 'needs', defaultOrder: 1 }),
    ];
    const expected = sameOrder.slice().sort((a, b) => new Intl.Collator('mr').compare(a.labelMr, b.labelMr));
    expect(rankItems(sameOrder, [], morning).map((row) => row.id)).toEqual(expected.map((row) => row.id));
  });

  it('ranks a category by the sum of its item scores', () => {
    const tea = item({ id: 'tea', labelMr: 'चहा', categoryId: 'needs', defaultOrder: 0 });
    const stick = item({ id: 'stick', labelMr: 'काठी', categoryId: 'body', defaultOrder: 0 });
    const ranked = rankCategories(categories, [stick, tea], [confirmed('tea', morning, 'morning')], morning);
    expect(ranked[0]?.id).toBe('needs');
    expect(ranked.map((category) => category.id)).toEqual(['needs', 'body']);
  });

  it('paginates four items and keeps दुसरं काही last, with मागे on item pages', () => {
    const rows = [0, 1, 2, 3, 4].map((order) =>
      item({ id: `i${order}`, labelMr: `वस्तू ${order}`, categoryId: 'needs', defaultOrder: order }),
    );
    const pages = paginate(rows, 4);
    expect(pages).toHaveLength(2);
    expect(pages[0]?.filter((slot) => slot.kind === 'item')).toHaveLength(4);
    expect(pages[0]?.at(-1)).toEqual({ kind: 'else' });
    expect(pages[0]?.at(-2)).toEqual({ kind: 'back' });
    expect(pages[1]?.at(-1)?.kind).toBe('else');
    expect(pages[1]?.some((slot) => slot.kind === 'back')).toBe(true);
  });

  it('puts चहा first in food at 07:30 after three morning confirms', () => {
    const water = item({ id: 'water', labelMr: 'पाणी', categoryId: 'needs', defaultOrder: 0 });
    const tea = item({ id: 'tea', labelMr: 'चहा', categoryId: 'needs', defaultOrder: 1 });
    const selections = [7, 7.1, 7.2].map((hour) =>
      confirmed('tea', new Date(2026, 0, 15, Math.floor(hour), Math.round((hour % 1) * 60)), 'morning'),
    );
    const ctx = buildFlowContext({
      items: [water, tea],
      selections,
      now: morning,
      responseMode: 'touch',
      cycles: 1,
      itemsPerPage: 4,
      listenMs: 2500,
    });
    const needs = ctx.categories.find((category) => category.option.id === 'needs');
    expect(needs?.pages[0]?.[0]?.labelMr).toBe('चहा');
    expect(whyFirst(tea, selections, morning)).toBe('सकाळी 3 वेळा निवडलं · एकूण 3');
  });

  it('leads each category with the illustrated phrases and hides the one-word duplicates', () => {
    const ctx = buildFlowContext({
      items: buildSeedItems(0),
      responseMode: 'partner',
      cycles: 1,
      itemsPerPage: 4,
      listenMs: 2500,
    });
    const labels = (id: string) =>
      ctx.categories
        .find((category) => category.option.id === id)
        ?.pages.flat()
        .filter((option) => option.kind === 'item')
        .map((option) => option.labelMr);
    expect(labels('person')?.slice(0, 5)).toEqual([
      'मला माझ्या मुलाशी बोलायचंय.',
      'मला माझ्या मुलीशी बोलायचंय.',
      'सून',
      'थोडं माझ्याजवळ बसा',
      'मला नातवाशी बोलायचंय.',
    ]);
    expect(labels('person')).not.toContain('मुलगा');
    expect(labels('person')).not.toContain('नातू');
    expect(labels('activities')?.slice(0, 4)).toEqual(['अंगणात बसायचंय', 'रेडिओ', 'बातम्या वाचून दाखवा', 'झोपायचंय']);
    expect(labels('today')?.slice(0, 5)).toEqual(['पंखा', 'दिवा', 'हीटर', 'आवाज कमी करा', 'संध्याकाळचा चहा-खाऊ']);
    expect(labels('needs')?.slice(0, 8)).toEqual(['काठी', 'चष्मा', 'रुमाल', 'शाल', 'औषध', 'पाणी', 'चहा', 'जेवण']);
    expect(labels('body')?.slice(0, 5)).toEqual(['अस्वस्थ वाटतंय', 'डोकं दुखतंय', 'थंडी वाजते', 'गरम होतंय', 'दुखतंय']);
    expect(ctx.rootOptions.map((option) => option.labelMr)).not.toContain('तातडीचं');
  });
});
