import { describe, expect, it } from 'vitest';
import { destinations } from '../data';
import { demandOverDays, fitHoltWinters, forecastDemand } from './demand';
import { makeDest, sales } from './testUtils';

describe('forecastDemand (Holt-Winters)', () => {
  it('recovers a clean weekly pattern (Thu-Sat peak)', () => {
    const d = makeDest({ id: 'd', salesHistory: sales('strawberry', 100, 0.5) });
    const f = forecastDemand(d, 'strawberry', 7);
    expect(f.method).toBe('holt_winters');
    expect(f.startDate).toBe('2026-11-26'); // day after the last history point (2026-11-25)
    expect(f.dailyKg).toHaveLength(7);
    // forecast days: Thu 26 Nov .. Wed 2 Dec -> first three are peak days
    expect(f.dailyKg[0]!).toBeGreaterThan(140);
    expect(f.dailyKg[3]!).toBeLessThan(110);
    expect(f.totalKg).toBeCloseTo(f.dailyKg.reduce((a, b) => a + b, 0), 0);
  });

  it('prediction interval brackets the point forecast and is non-negative', () => {
    const f = forecastDemand(destinations[0]!, 'strawberry', 14);
    f.dailyKg.forEach((v, i) => {
      expect(f.lowerKg![i]!).toBeLessThanOrEqual(v);
      expect(f.upperKg![i]!).toBeGreaterThanOrEqual(v);
      expect(f.lowerKg![i]!).toBeGreaterThanOrEqual(0);
    });
  });

  it('no history -> zeros; short history -> mean fallback', () => {
    const none = forecastDemand(makeDest({ id: 'x', salesHistory: {} }), 'strawberry', 5);
    expect(none.dailyKg).toEqual([0, 0, 0, 0, 0]);
    expect(none.method).toBe('none');
    const short = makeDest({ id: 'y', salesHistory: { strawberry: [{ date: '2026-12-01', kg: 10 }, { date: '2026-12-02', kg: 30 }] } });
    const f = forecastDemand(short, 'strawberry', 3);
    expect(f.method).toBe('mean');
    expect(f.dailyKg).toEqual([20, 20, 20]);
  });

  it('never forecasts negative demand and handles horizon 0', () => {
    const falling = { strawberry: Array.from({ length: 28 }, (_, i) => ({ date: `2026-11-${String(i + 1).padStart(2, '0')}`, kg: Math.max(0, 100 - i * 5) })) };
    const f = forecastDemand(makeDest({ id: 'z', salesHistory: falling }), 'strawberry', 10);
    f.dailyKg.forEach((v) => expect(v).toBeGreaterThanOrEqual(0));
    expect(forecastDemand(destinations[0]!, 'strawberry', 0).dailyKg).toEqual([]);
  });

  it('fitHoltWinters needs two seasons', () => {
    expect(fitHoltWinters([1, 2, 3])).toBeNull();
    expect(fitHoltWinters(Array.from({ length: 14 }, () => 5))?.level).toBeCloseTo(5);
  });

  it('demandOverDays pro-rates the partial last day', () => {
    const f = { destinationId: 'd', productId: 'p', dailyKg: [10, 20, 30], totalKg: 60 };
    expect(demandOverDays(f, 1.5)).toBe(20);
    expect(demandOverDays(f, 10)).toBe(60);
    expect(demandOverDays(f, 0)).toBe(0);
  });
});
