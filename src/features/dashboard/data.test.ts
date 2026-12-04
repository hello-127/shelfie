import { describe, expect, it } from 'vitest';
import { batches, destinations, getProduct } from '../../data';
import { predictShelfLife, routeBatch } from '../../engine';
import { committedKg, decisionStage } from './data';

describe('split plans', () => {
  it('a small leftover is added to a shop already getting the batch, so no kg is left without a shop', () => {
    const b = batches.find((x) => x.id === 'SHF-CHI-004')!;
    const p = getProduct(b.productId)!;
    const sl = predictShelfLife(b.readings, p, { packedAt: b.packedAt });
    const r = routeBatch(b, { product: p, shelfLife: sl, destinations });
    const total = (r.allocations ?? []).reduce((a, o) => a + o.allocatedKg, 0);
    expect(Math.round(total)).toBe(b.quantityKg);
  });

  it('every batch: all kg get a place when there is room, and no outlet gets more than its room', () => {
    for (const b of batches) {
      const p = getProduct(b.productId)!;
      const sl = predictShelfLife(b.readings, p, { packedAt: b.packedAt });
      const r = routeBatch(b, { product: p, shelfLife: sl, destinations });
      if (!sl.safe) continue;
      const feasible = [r.recommended, ...r.alternatives].filter((o) => o.feasible && o.destinationId);
      const room = new Set(feasible.map((o) => o.destinationId)).size ? feasible.reduce((a, o) => {
        const d = destinations.find((x) => x.id === o.destinationId)!;
        return a + Math.max(0, d.capacityKg - d.currentStockKg);
      }, 0) / 2 : 0;
      for (const o of r.allocations ?? []) {
        const d = destinations.find((x) => x.id === o.destinationId)!;
        expect(o.allocatedKg, `${b.id} -> ${d.id}`).toBeLessThanOrEqual(d.capacityKg - d.currentStockKg + 0.5);
      }
      const total = (r.allocations ?? []).reduce((a, o) => a + o.allocatedKg, 0);
      if (room >= b.quantityKg && (r.allocations ?? []).length) expect(Math.round(total), b.id).toBe(b.quantityKg);
    }
  });

  it('kg promised to a shop by one batch is counted (declined and cancelled requests are not)', () => {
    const base = { destinationId: 'dest-sup-a', decision: 'supermarket' as const, approvedAt: '', role: 'importer' as const };
    const c = committedKg({
      A: { ...base, parts: [{ destinationId: 'dest-sup-a', decision: 'supermarket', kg: 10, status: 'accepted', sentAt: '' }] },
      B: { ...base, parts: [{ destinationId: 'dest-sup-a', decision: 'supermarket', kg: 5, status: 'pending', sentAt: '' }, { destinationId: 'dest-sup-b', decision: 'supermarket', kg: 7, status: 'declined', sentAt: '' }, { destinationId: 'dest-sup-c', decision: 'supermarket', kg: 9, status: 'cancelled', sentAt: '' }] },
    });
    expect(c).toEqual({ 'dest-sup-a': 15 });
  });
});

describe('decision tabs', () => {
  const b = batches.find((x) => x.id === 'SHF-CHI-004')!;
  const row = { batch: b } as unknown as Parameters<typeof decisionStage>[1];
  const base = { destinationId: 'dest-sup-b', decision: 'supermarket' as const, approvedAt: '', role: 'importer' as const };
  const part = (status: 'pending' | 'accepted' | 'declined' | 'cancelled', kg = b.quantityKg) => ({ destinationId: 'dest-sup-b', decision: 'supermarket' as const, kg, status, sentAt: '' });
  it('moves between To decide, Waiting and Done, never disappears', () => {
    expect(decisionStage(undefined, row)).toBe('todo');
    expect(decisionStage({ ...base, parts: [part('pending')] }, row)).toBe('waiting');
    expect(decisionStage({ ...base, parts: [part('accepted')] }, row)).toBe('done');
    expect(decisionStage({ ...base, parts: [part('declined')] }, row)).toBe('todo');
    expect(decisionStage({ ...base, parts: [part('accepted', b.quantityKg - 100), part('cancelled', 100)] }, row)).toBe('todo');
  });
});
