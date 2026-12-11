import { beforeEach, describe, expect, it } from 'vitest';
import { timeBucket } from '../bucket';
import { mr } from '../strings.mr';
import { db } from '../../storage/db';
import { ensureSeed, listItems, moveItem } from '../../storage/items';
import { initialState, reduce } from './machine';
import { buildFlowContext } from './options';
import { currentOption } from './selectors';

const sonId = 'seed.home.talk-son';
const daughterId = 'seed.home.talk-daughter';

beforeEach(async () => {
  await db.delete();
  await db.open();
});

async function firstSpoken(categoryId: 'person'): Promise<string> {
  const now = new Date();
  const ctx = buildFlowContext({
    items: await listItems(),
    selections: await db.selections.toArray(),
    now,
    responseMode: 'partner',
    cycles: 1,
    itemsPerPage: 4,
    listenMs: 2500,
  });
  const opened = reduce(
    reduce(initialState, { type: 'START' }, ctx),
    { type: 'OPEN_CATEGORY', categoryId },
    ctx,
  );
  return currentOption(opened, ctx)?.labelMr ?? '';
}

describe('per-category order', () => {
  it('persists a swap inside माझी माणसं and speaks that item first', async () => {
    await ensureSeed();
    const now = Date.now();
    await db.selections.add({
      id: 'son-pick',
      itemId: sonId,
      categoryId: 'person',
      at: now,
      bucket: timeBucket(now),
      outcome: 'confirmed',
      method: 'touch',
    });
    const daughterBefore = await db.items.get(daughterId);

    expect(await firstSpoken('person')).toBe(mr['seed.home.talk-son']);

    await moveItem(daughterId, 'up');

    const [daughter, son] = await db.items.bulkGet([daughterId, sonId]);
    expect(daughter?.sortOrder).toBe(0);
    expect(son?.sortOrder).toBe(1);
    expect(daughter?.defaultOrder).toBe(daughterBefore?.defaultOrder);
    expect((await listItems()).find((item) => item.id === daughterId)?.sortOrder).toBe(0);
    expect(await firstSpoken('person')).toBe(mr['seed.home.talk-daughter']);
  });
});
