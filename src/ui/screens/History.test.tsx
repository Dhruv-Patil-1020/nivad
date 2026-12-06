import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { db } from '../../storage/db';
import { HistoryScreen } from './History';

beforeEach(async () => {
  await db.delete();
  await db.open();
});

describe('History', () => {
  it('explains why the top item is first', async () => {
    const now = Date.now();
    await db.items.add({
      id: 'tea',
      categoryId: 'needs',
      labelMr: 'चहा',
      defaultOrder: 0,
      archived: 0,
      createdAt: now,
      updatedAt: now,
    });
    await db.selections.bulkAdd([
      { id: 'a', itemId: 'tea', categoryId: 'needs', at: now, bucket: 'morning', outcome: 'confirmed', method: 'touch' },
      { id: 'b', itemId: 'tea', categoryId: 'needs', at: now - 1000, bucket: 'morning', outcome: 'rejected', method: 'touch' },
    ]);
    render(<HistoryScreen onBack={() => undefined} />);
    expect(await screen.findByRole('heading', { name: 'का पहिलं?' })).toBeInTheDocument();
    expect(await screen.findByText(/चहा: .+ वेळा निवडलं · एकूण 1/)).toBeInTheDocument();
    expect(screen.getByText('नाकारलेले / पुष्टी नाही')).toBeInTheDocument();
  });
});
