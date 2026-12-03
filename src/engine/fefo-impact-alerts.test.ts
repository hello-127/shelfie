import { describe, expect, it } from 'vitest';
import type { RouteOption } from '../types';
import { evaluateAlerts } from './alerts';
import { fefoFlag, fefoSort, fefoSortFlagged } from './fefo';
import { computeImpact } from './impact';
import { routeBatch } from './routing';
import { makeBatch, makeDest, makeReadings, sl, strawberry, T0 } from './testUtils';

describe('fefoSort', () => {
  it('unsafe first, then lowest p50, missing shelf life last', () => {
    const items = [
      { batch: makeBatch({ id: 'a' }), shelfLife: sl({ p50: 5 }) },
      { batch: makeBatch({ id: 'b' }), shelfLife: sl({ p50: 9, safe: false }) },
      { batch: makeBatch({ id: 'c' }) },
      { batch: makeBatch({ id: 'd' }), shelfLife: sl({ p50: 1, label: 'red' }) },
    ];
    expect(fefoSort(items).map((x) => x.batch.id)).toEqual(['b', 'd', 'a', 'c']);
    expect(fefoSortFlagged(items).map((x) => x.fefoFlag)).toEqual(['unsafe', 'use_first', null, null]);
    expect(fefoSort([])).toEqual([]);
  });
  it('ties break on packedAt; input is not mutated', () => {
    const items = [
      { batch: makeBatch({ id: 'new', packedAt: '2026-12-02T00:00:00Z' }), shelfLife: sl() },
      { batch: makeBatch({ id: 'old', packedAt: '2026-12-01T00:00:00Z' }), shelfLife: sl() },
    ];
    expect(fefoSort(items).map((x) => x.batch.id)).toEqual(['old', 'new']);
    expect(items[0]!.batch.id).toBe('new');
    expect(fefoFlag(undefined)).toBeNull();
  });
});

describe('computeImpact', () => {
  const opt = (over: Partial<RouteOption>): RouteOption => ({
    destinationId: 'X', decision: 'supermarket', score: 1, daysLeftOnArrival: 3, allocatedKg: 100, feasible: true, reasons: [], ...over,
  });
  it('defines rerouted / discounted / rescued / saved / water, per product', () => {
    const planned = makeBatch({ id: 'p', plannedDestinationId: 'A' });
    const r = computeImpact([
      { batch: planned, option: opt({ destinationId: 'B', allocatedKg: 100 }), product: strawberry }, // rerouted
      { batch: planned, option: opt({ destinationId: 'D', decision: 'discount', allocatedKg: 50 }), product: strawberry }, // rerouted + discount (counted once)
      { batch: makeBatch({ id: 'q' }), option: opt({ destinationId: 'R', decision: 'rescue', allocatedKg: 30 }), product: strawberry },
      { batch: makeBatch({ id: 's' }), option: opt({ destinationId: 'A', allocatedKg: 500 }), product: strawberry }, // normal sale: not "saved"
      { batch: makeBatch({ id: 'u' }), option: opt({ destinationId: null, decision: 'blocked', allocatedKg: 0 }), product: strawberry },
    ]);
    expect(r.kgRerouted).toBe(150);
    expect(r.kgDiscounted).toBe(50);
    expect(r.kgRescued).toBe(30);
    expect(r.kgSaved).toBe(180);
    expect(r.waterSavedL).toBe(180 * 962);
    expect(r.batchesRouted).toBe(3);
    expect(r.perProduct?.strawberry?.kgSaved).toBe(180);
  });
  it('uses the routing result to only count a reroute if the planned destination rejected the batch', () => {
    const batch = makeBatch({ plannedDestinationId: 'A', quantityKg: 100 });
    const routing = routeBatch(batch, {
      product: strawberry, shelfLife: sl({ p10: 6, p50: 7, p90: 8 }),
      destinations: [makeDest({ id: 'A', travelHours: 6 }), makeDest({ id: 'B', travelHours: 1 })],
    });
    const optB = [routing.recommended, ...routing.alternatives].find((o) => o.destinationId === 'B')!;
    expect(computeImpact([{ batch, option: { ...optB, allocatedKg: 100 }, product: strawberry, routing }]).kgRerouted).toBe(0);
  });
  it('empty input', () => {
    expect(computeImpact([])).toMatchObject({ kgSaved: 0, kgRescued: 0, kgDiscounted: 0, waterSavedL: 0, batchesRouted: 0 });
  });
});

describe('evaluateAlerts', () => {
  const dests = [makeDest({ id: 'A', minDaysOnArrival: 5 }), makeDest({ id: 'D', type: 'discount', minDaysOnArrival: 1 })];
  const batch = makeBatch({ plannedDestinationId: 'A', readings: makeReadings(12, () => 0) });

  it('no alert while the batch still meets the planned minimum', () => {
    expect(evaluateAlerts(batch, strawberry, { destinations: dests })).toEqual([]);
  });
  it('heat spike pushes p10 below the planned minimum -> warning + reroute suggestion', () => {
    const hot = makeReadings(3, () => 25, 92, T0 + 12.25 * 3_600_000);
    const alerts = evaluateAlerts(batch, strawberry, { newReadings: hot, destinations: dests });
    const codes = alerts.map((a) => a.code);
    expect(codes).toEqual(['temp_excursion', 'below_planned_min', 'reroute_suggested']);
    expect(alerts[1]?.params).toMatchObject({ destinationId: 'A', needed: 5 });
    expect(alerts[2]?.params?.destinationId).toBe('D');
  });
  it('unsafe -> single critical alert', () => {
    const spike = makeReadings(6, () => 35, 92, T0 + 12.25 * 3_600_000);
    const alerts = evaluateAlerts(batch, strawberry, { newReadings: spike, destinations: dests });
    expect(alerts).toHaveLength(1);
    expect(alerts[0]?.severity).toBe('critical');
  });
  it('original 2-argument call still works', () => {
    expect(evaluateAlerts(makeBatch(), strawberry)).toEqual([]);
  });
});
