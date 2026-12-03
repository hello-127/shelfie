import { describe, expect, it } from 'vitest';
import { batches, destinations, products } from '../data';
import { markdownPriceFactor, routeBatch } from './routing';
import { predictShelfLife } from './shelfLife';
import { makeBatch, makeDest, sales, sl, strawberry, yogurt } from './testUtils';

const byId = (r: ReturnType<typeof routeBatch>, id: string) => [r.recommended, ...r.alternatives].find((o) => o.destinationId === id)!;

describe('routeBatch - brief example', () => {
  // Strawberries with ~3 days left. Retailer A needs 5 days (rejected), Retailer B needs 2 and has high demand
  // (recommended), Retailer C needs 3 with low demand (feasible but less favourable), rescue partner as fallback.
  const dests = [
    makeDest({ id: 'A', minDaysOnArrival: 5, salesHistory: sales('strawberry', 200), travelHours: 2 }),
    makeDest({ id: 'B', minDaysOnArrival: 2, salesHistory: sales('strawberry', 200), travelHours: 2 }),
    makeDest({ id: 'C', minDaysOnArrival: 3, salesHistory: sales('strawberry', 15), travelHours: 2 }),
    makeDest({ id: 'R', type: 'rescue', minDaysOnArrival: 0.5, acceptsUseBy: false, salesHistory: {}, priceFactor: 0 }),
  ];
  const r = routeBatch(makeBatch({ quantityKg: 300 }), { product: strawberry, shelfLife: sl({ p10: 3.2, p50: 3.6, p90: 4 }), destinations: dests, now: '2026-12-04T06:00:00Z' });

  it('rejects A with a below_min_days reason code + params', () => {
    const a = byId(r, 'A');
    expect(a.status).toBe('rejected');
    expect(a.reasons[0]).toEqual({ code: 'below_min_days', params: { needed: 5, onArrival: 3.1 } });
  });
  it('recommends B (high demand) with the whole quantity', () => {
    expect(r.recommended.destinationId).toBe('B');
    expect(r.recommended.status).toBe('recommended');
    expect(r.recommended.allocatedKg).toBe(300);
    expect(r.recommended.reasons.map((x) => x.code)).toContain('high_demand');
  });
  it('C is possible but scores lower (low demand)', () => {
    const c = byId(r, 'C');
    expect(c.status).toBe('possible');
    expect(c.score).toBeLessThan(r.recommended.score);
    expect(c.reasons.map((x) => x.code)).toContain('low_demand');
  });
  it('rescue partner is the fallback', () => {
    const res = byId(r, 'R');
    expect(res.status).toBe('possible');
    expect(res.reasons.map((x) => x.code)).toContain('fallback');
  });
  it('returns every destination exactly once', () => {
    expect([r.recommended, ...r.alternatives].map((o) => o.destinationId).sort()).toEqual(['A', 'B', 'C', 'R']);
    expect(r.unallocatedKg).toBe(0);
  });
});

describe('routeBatch - rules', () => {
  it('unsafe is NEVER routed: blocked, every destination rejected', () => {
    const r = routeBatch(makeBatch(), {
      product: strawberry, shelfLife: sl({ safe: false, reasons: [{ code: 'severe_excursion' }] }),
      destinations: [makeDest({ id: 'B' }), makeDest({ id: 'R', type: 'rescue', minDaysOnArrival: 0.5 })],
    });
    expect(r.recommended.decision).toBe('blocked');
    expect(r.recommended.destinationId).toBeNull();
    expect(r.reasons.map((x) => x.code)).toEqual(['batch_unsafe', 'severe_excursion']);
    expect(r.allocations).toEqual([]);
    r.alternatives.forEach((o) => {
      expect(o.status).toBe('rejected');
      expect(o.allocatedKg).toBe(0);
    });
  });

  it('no retail or discount fits but safe -> food rescue partner', () => {
    const r = routeBatch(makeBatch({ quantityKg: 200 }), {
      product: strawberry, shelfLife: sl({ p10: 1, p50: 1.5, p90: 2 }),
      destinations: [makeDest({ id: 'A', minDaysOnArrival: 3 }), makeDest({ id: 'D', type: 'discount', minDaysOnArrival: 2 }), makeDest({ id: 'R', type: 'rescue', minDaysOnArrival: 0.5 })],
    });
    expect(r.recommended.destinationId).toBe('R');
    expect(r.recommended.decision).toBe('rescue');
    expect(r.recommended.allocatedKg).toBe(200);
    expect(r.reasons.map((x) => x.code)).toContain('rescue_fallback');
  });

  it('safe but nothing fits at all -> blocked with no_feasible_destination', () => {
    const r = routeBatch(makeBatch(), { product: strawberry, shelfLife: sl({ p10: 0.2, p50: 0.4, p90: 0.8 }), destinations: [makeDest({ id: 'A' })] });
    expect(r.recommended.decision).toBe('blocked');
    expect(r.reasons[0]?.code).toBe('no_feasible_destination');
  });

  it('splits across destinations when capacity is short, highest score first', () => {
    const r = routeBatch(makeBatch({ quantityKg: 900 }), {
      product: strawberry, shelfLife: sl({ p10: 6, p50: 7, p90: 8 }),
      destinations: [makeDest({ id: 'A', capacityKg: 500, travelHours: 1, salesHistory: sales('strawberry', 300) }), makeDest({ id: 'B', capacityKg: 500, travelHours: 6, salesHistory: sales('strawberry', 300) })],
    });
    expect(r.allocations?.map((a) => a.destinationId)).toEqual(['A', 'B']);
    expect(r.allocations?.[0]?.allocatedKg).toBe(500);
    expect(r.allocations?.[1]?.allocatedKg).toBe(400);
    expect(r.reasons).toContainEqual({ code: 'split', params: { count: 2 } });
  });

  it('capacity filter and destination overrides', () => {
    const full = makeDest({ id: 'A', capacityKg: 500, currentStockKg: 500 });
    const ctx = { product: strawberry, shelfLife: sl({ p10: 6, p50: 7, p90: 8 }), destinations: [full] };
    expect(byId(routeBatch(makeBatch(), ctx), 'A').reasons[0]?.code).toBe('no_capacity');
    const r = routeBatch(makeBatch(), { ...ctx, overrides: { A: { currentStockKg: 0 } } });
    expect(r.recommended.destinationId).toBe('A');
  });

  it('use_by product is never sent to a destination that does not accept use_by', () => {
    const r = routeBatch(makeBatch({ productId: 'yogurt' }), {
      product: yogurt, shelfLife: sl({ p10: 1, p50: 1.2, p90: 1.5 }),
      destinations: [makeDest({ id: 'R', type: 'rescue', minDaysOnArrival: 0.5, acceptsUseBy: false, salesHistory: {} })],
    });
    expect(byId(r, 'R').reasons.map((x) => x.code)).toContain('use_by_not_accepted');
    expect(r.recommended.decision).toBe('blocked');
  });

  it('discount option carries a markdown from the config table', () => {
    const r = routeBatch(makeBatch(), { product: strawberry, shelfLife: sl({ p10: 2.5, p50: 3, p90: 3.5 }), destinations: [makeDest({ id: 'D', type: 'discount' })] });
    expect(r.recommended.decision).toBe('discount');
    expect(r.recommended.priceFactor).toBe(0.7);
    expect(r.recommended.markdownPct).toBe(30);
    expect(markdownPriceFactor(5)).toBe(0.8);
    expect(markdownPriceFactor(0.2)).toBe(0.4);
  });

  it('a warm last mile consumes more life than ideal cold transport (configurable)', () => {
    const ctx = { product: strawberry, shelfLife: sl({ p10: 5, p50: 6, p90: 7 }), destinations: [makeDest({ id: 'A', travelHours: 12 })] };
    const cold = routeBatch(makeBatch(), ctx).recommended.daysLeftOnArrival;
    const warm = routeBatch(makeBatch(), { ...ctx, config: { lastMileTempC: 20 } }).recommended.daysLeftOnArrival;
    expect(cold).toBe(5.5);
    expect(warm).toBeLessThan(cold - 3);
  });

  it('simulated data: unsafe batch is blocked; every routed kg goes to a feasible destination', () => {
    for (const b of batches) {
      const p = products.find((x) => x.id === b.productId)!;
      const s = predictShelfLife(b.readings, p, { packedAt: b.packedAt });
      const r = routeBatch(b, { product: p, shelfLife: s, destinations });
      const allocated = (r.allocations ?? []).reduce((a, o) => a + o.allocatedKg, 0);
      expect(allocated + (r.unallocatedKg ?? 0)).toBeCloseTo(b.quantityKg, 0);
      (r.allocations ?? []).forEach((o) => expect(o.feasible).toBe(true));
      if (!s.safe) expect(r.recommended.decision).toBe('blocked');
    }
    const unsafe = batches.find((b) => b.id === 'SHF-CHI-008')!;
    const chicken = products.find((p) => p.id === 'chicken')!;
    const s = predictShelfLife(unsafe.readings, chicken, { packedAt: unsafe.packedAt });
    expect(routeBatch(unsafe, { product: chicken, shelfLife: s, destinations }).recommended.decision).toBe('blocked');
  });
});
