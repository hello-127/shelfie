import { describe, expect, it } from 'vitest';
import { fefoSort, forecastDemand, predictShelfLife, routeBatch } from './index';
import { batches, destinations, products } from '../data';

describe('engine public API', () => {
  it('return well-formed shapes', () => {
    const b = batches[0]!;
    const p = products.find((x) => x.id === b.productId)!;
    const sl = predictShelfLife(b.readings, p);
    expect(sl.p10).toBeLessThanOrEqual(sl.p50);
    expect(sl.p50).toBeLessThanOrEqual(sl.p90);
    expect(forecastDemand(destinations[0]!, p.id, 7).dailyKg).toHaveLength(7);
    expect(routeBatch(b, { product: p, shelfLife: sl, destinations }).batchId).toBe(b.id);
    expect(fefoSort(batches.map((batch) => ({ batch })))).toHaveLength(batches.length);
  });
});
