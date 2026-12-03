// First-Expired-First-Out ordering.
import type { Batch, ShelfLifeResult } from '../types';

export type FefoFlag = 'unsafe' | 'use_first' | null;

/** Flag: unsafe (blocked, pull from stock) or use_first (red label: sell/move today). */
export function fefoFlag(sl?: ShelfLifeResult): FefoFlag {
  if (!sl) return null;
  if (!sl.safe) return 'unsafe';
  if (sl.label === 'red') return 'use_first';
  return null;
}

/**
 * Sort: unsafe first (they must be pulled), then lowest p50 days left, then oldest packedAt.
 * Items without a shelf-life result go last.
 */
export function fefoSort<T extends { batch: Batch; shelfLife?: ShelfLifeResult }>(items: T[]): T[] {
  return [...items].sort((a, b) => {
    const sa = a.shelfLife;
    const sb = b.shelfLife;
    if (!sa || !sb) {
      if (sa !== sb) return sa ? -1 : 1;
    } else {
      if (sa.safe !== sb.safe) return sa.safe ? 1 : -1;
      if (sa.p50 !== sb.p50) return sa.p50 - sb.p50;
      if (sa.p10 !== sb.p10) return sa.p10 - sb.p10;
    }
    return a.batch.packedAt.localeCompare(b.batch.packedAt) || a.batch.id.localeCompare(b.batch.id);
  });
}

/** Added by chat 2: fefoSort plus a flag per item. */
export function fefoSortFlagged<T extends { batch: Batch; shelfLife?: ShelfLifeResult }>(items: T[]): (T & { fefoFlag: FefoFlag })[] {
  return fefoSort(items).map((it) => ({ ...it, fefoFlag: fefoFlag(it.shelfLife) }));
}
