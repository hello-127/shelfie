import { describe, expect, it } from 'vitest';
import { batches, destinations, getProduct } from '../../data';
import { predictShelfLife, routeBatch } from '../../engine';
import { committedKg } from './data';

describe('split plans', () => {
  it('a small leftover is added to a shop already getting the batch, so no kg is left without a shop', () => {
    const b = batches.find((x) => x.id === 'SHF-CHI-004')!;
    const p = getProduct(b.productId)!;
    const sl = predictShelfLife(b.readings, p, { packedAt: b.packedAt });
    const r = routeBatch(b, { product: p, shelfLife: sl, destinations });
    const total = (r.allocations ?? []).reduce((a, o) => a + o.allocatedKg, 0);
    expect(Math.round(total)).toBe(b.quantityKg);
  });

  it('kg promised to a shop by one batch is counted (declined requests are not)', () => {
    const base = { destinationId: 'dest-sup-a', decision: 'supermarket' as const, approvedAt: '', role: 'importer' as const };
    const c = committedKg({
      A: { ...base, parts: [{ destinationId: 'dest-sup-a', decision: 'supermarket', kg: 10, status: 'accepted', sentAt: '' }] },
      B: { ...base, parts: [{ destinationId: 'dest-sup-a', decision: 'supermarket', kg: 5, status: 'pending', sentAt: '' }, { destinationId: 'dest-sup-b', decision: 'supermarket', kg: 7, status: 'declined', sentAt: '' }] },
    });
    expect(c).toEqual({ 'dest-sup-a': 15 });
  });
});
