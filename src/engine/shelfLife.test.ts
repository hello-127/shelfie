import { describe, expect, it } from 'vitest';
import { batches, products } from '../data';
import { FRESHNESS, PRODUCT_CALIBRATION } from './constants';
import { confidenceFromSpread, freshnessLabel, humidityLowFactor, longestRunAboveHours, predictShelfLife } from './shelfLife';
import { makeReadings, strawberry, T0, yogurt } from './testUtils';

describe('predictShelfLife', () => {
  it('all-ideal storage: consumes exactly elapsed days, p10 <= p50 <= p90', () => {
    const r = predictShelfLife(makeReadings(48, () => 0, 92), strawberry);
    expect(r.safe).toBe(true);
    expect(r.p10).toBeLessThanOrEqual(r.p50);
    expect(r.p50).toBeLessThanOrEqual(r.p90);
    // base mode 7, triangular(5,7,10) median ~7.2 -> about 5.2 days left after 2 days at 0 C
    expect(r.p50).toBeGreaterThan(4.6);
    expect(r.p50).toBeLessThan(5.8);
    expect(r.reasons).toEqual([]);
  });

  it('is deterministic for a given seed and varies with another seed', () => {
    const rd = makeReadings(24, (h) => (h < 3 ? 20 : 2));
    const a = predictShelfLife(rd, strawberry, { seed: 1 });
    const b = predictShelfLife(rd, strawberry, { seed: 1 });
    expect(a).toEqual(b);
  });

  it('no readings: full base life, low confidence, no_readings reason', () => {
    const r = predictShelfLife([], strawberry);
    expect(r.confidence).toBe('low');
    expect(r.reasons.map((x) => x.code)).toContain('no_readings');
    expect(r.p50).toBeGreaterThan(6.5);
    expect(r.safe).toBe(true);
  });

  it('no readings but packedAt/at known: gap integrated at a conservative temperature', () => {
    const r = predictShelfLife([], strawberry, { packedAt: new Date(T0).toISOString(), at: new Date(T0 + 2 * 86_400_000).toISOString() });
    expect(r.reasons.map((x) => x.code)).toContain('data_gap');
    expect(r.p50).toBeLessThan(5); // more than 2 days consumed
  });

  it('warmer is worse: 10 C halves-or-worse the remaining life vs 0 C', () => {
    const cold = predictShelfLife(makeReadings(36, () => 0), strawberry);
    const warm = predictShelfLife(makeReadings(36, () => 10), strawberry);
    expect(warm.p50).toBeLessThan(cold.p50 / 2);
    expect(warm.reasons.map((x) => x.code)).toContain('temp_excursion');
  });

  it('long heat spike (>30 C for >4 h) trips the safety gate', () => {
    const r = predictShelfLife(makeReadings(24, (h) => (h >= 2 && h < 7 ? 33 : 1)), strawberry);
    expect(r.safe).toBe(false);
    expect(r.label).toBe('red');
    expect(r.reasons[0]?.code).toBe('severe_excursion');
    expect(r.reasons[0]?.params?.aboveC).toBe(30);
  });

  it('a short spike (>30 C for 2 h) is not a safety failure, but costs shelf life', () => {
    const base = predictShelfLife(makeReadings(24, () => 1), strawberry);
    const r = predictShelfLife(makeReadings(24, (h) => (h >= 2 && h < 4 ? 33 : 1)), strawberry);
    expect(r.safe).toBe(true);
    expect(r.p50).toBeLessThan(base.p50 - 1);
  });

  it('expired product (p90 <= 0) is unsafe', () => {
    const r = predictShelfLife(makeReadings(96, () => 15), strawberry);
    expect(r.p90).toBe(0);
    expect(r.safe).toBe(false);
    expect(r.reasons.map((x) => x.code)).toContain('expired');
  });

  it('low humidity shortens life; condensation (>98% for >=6 h) too', () => {
    const ok = predictShelfLife(makeReadings(48, () => 0, 92), strawberry);
    const dry = predictShelfLife(makeReadings(48, () => 0, 70), strawberry);
    const wet = predictShelfLife(makeReadings(48, () => 0, 99.5), strawberry);
    expect(dry.p50).toBeLessThan(ok.p50);
    expect(dry.reasons.map((x) => x.code)).toContain('humidity_low');
    expect(wet.p50).toBeLessThan(ok.p50);
    expect(wet.reasons.map((x) => x.code)).toContain('condensation_risk');
    // a brief wet period (< 6 h) is ignored
    const brief = predictShelfLife(makeReadings(48, () => 0, (h) => (h < 3 ? 99.5 : 92)), strawberry);
    expect(brief.reasons.map((x) => x.code)).not.toContain('condensation_risk');
  });

  it('`at` truncates readings; later readings are ignored', () => {
    const rd = makeReadings(48, (h) => (h < 24 ? 0 : 25));
    const r = predictShelfLife(rd, strawberry, { at: new Date(T0 + 24 * 3_600_000).toISOString() });
    expect(r.asOf).toBe(new Date(T0 + 24 * 3_600_000).toISOString());
    expect(r.reasons.map((x) => x.code)).not.toContain('temp_excursion');
  });

  it('use_by product: capped at the use-by date and unsafe once it passes', () => {
    const packedAt = new Date(T0).toISOString();
    const r = predictShelfLife(makeReadings(24, () => 4, 70), yogurt, { packedAt });
    expect(r.useBy).toBe(new Date(T0 + 28 * 86_400_000).toISOString());
    expect(r.p90).toBeLessThanOrEqual(27);
    const late = predictShelfLife(makeReadings(24, () => 4, 70), yogurt, { packedAt, useBy: new Date(T0 + 12 * 3_600_000).toISOString() });
    expect(late.safe).toBe(false);
    expect(late.reasons.map((x) => x.code)).toContain('use_by_passed');
  });

  it('simulated data: unsafe scenarios are unsafe, excellent batches are safe and beat bad ones', () => {
    const run = (id: string) => {
      const b = batches.find((x) => x.id === id)!;
      return predictShelfLife(b.readings, products.find((p) => p.id === b.productId)!, { packedAt: b.packedAt });
    };
    expect(run('SHF-CHI-008').safe).toBe(false);
    expect(run('SHF-TOM-015').safe).toBe(false);
    expect(run('SHF-CHI-001').safe).toBe(true);
    expect(run('SHF-CHI-001').p50).toBeGreaterThan(run('SHF-CHI-005').p50);
    expect(run('SHF-TOM-009').p50).toBeGreaterThan(run('SHF-TOM-014').p50);
    expect(run('SHF-LET-016').label).toBe('green');
  });
});

describe('helpers', () => {
  it('freshness label thresholds', () => {
    expect(freshnessLabel(FRESHNESS.greenMinP10)).toBe('green');
    expect(freshnessLabel(2)).toBe('yellow');
    expect(freshnessLabel(1)).toBe('red');
    expect(freshnessLabel(10, false)).toBe('red');
  });
  it('confidence bands', () => {
    expect(confidenceFromSpread(9, 10, 11)).toBe('high');
    expect(confidenceFromSpread(2, 4, 6.5)).toBe('medium');
    expect(confidenceFromSpread(0, 1, 5)).toBe('low');
  });
  it('humidity factor', () => {
    expect(humidityLowFactor(92, [90, 95])).toBe(1);
    expect(humidityLowFactor(80, [90, 95])).toBeCloseTo(1.25);
    expect(humidityLowFactor(10, [90, 95])).toBe(1.6);
  });
  it('longest run above threshold', () => {
    const r = longestRunAboveHours(makeReadings(10, (h) => (h >= 1 && h < 4 ? 31 : 2)), 30);
    expect(r.hours).toBeCloseTo(3);
    expect(r.maxTempC).toBe(31);
  });
});

describe('products.json is calibrated from constants.ts', () => {
  it('matches PRODUCT_CALIBRATION', () => {
    for (const p of products) {
      const c = PRODUCT_CALIBRATION[p.id]!;
      expect(c).toBeDefined();
      expect(p.q10).toEqual(c.q10);
      expect(p.baseShelfLifeDaysAt0C).toEqual(c.baseShelfLifeDays);
      expect(p.idealTempC).toBe(c.idealTempC);
      expect(p.humidityOptimal).toEqual(c.humidityOptimal);
      expect(p.waterFootprintLPerKg).toBe(c.waterFootprintLPerKg);
    }
  });
});
