import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useState } from 'react';
import { mr } from '../domain/strings.mr';
import type { CategoryId, Item } from '../domain/types';
import { ensureSeed, listItems } from '../storage/items';

export function useInventory(categoryId?: CategoryId): {
  items: Item[] | undefined;
  error: string | null;
} {
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void ensureSeed().catch(() => {
      if (!cancelled) setError(mr['err.storage']);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const items = useLiveQuery(() => listItems(categoryId), [categoryId]);
  return { items, error };
}
