// Test fixtures for engine tests (not imported by app code).
import type { Batch, Destination, ProductProfile, Reading, ShelfLifeResult } from '../types';

export const T0 = Date.parse('2026-12-01T00:00:00Z');

/** Readings every 15 min for `hours`, temperature from fn(hourOffset). */
export function makeReadings(hours: number, temp: (h: number) => number, rh: number | ((h: number) => number) = 92, start = T0): Reading[] {
  const out: Reading[] = [];
  for (let m = 0; m <= hours * 60; m += 15) {
    const h = m / 60;
    out.push({ t: new Date(start + m * 60_000).toISOString(), tempC: temp(h), rh: typeof rh === 'number' ? rh : rh(h) });
  }
  return out;
}

export const strawberry: ProductProfile = {
  id: 'strawberry', name: { en: 'Strawberries', ar: 'فراولة' }, gtin: '00200000000011', idealTempC: 0,
  baseShelfLifeDaysAt0C: { min: 5, mode: 7, max: 10 }, q10: { min: 2.2, mode: 3.1, max: 4.1 },
  humidityOptimal: [90, 95], dateType: 'best_before', waterFootprintLPerKg: 962, status: 'full', sources: [],
};

export const yogurt: ProductProfile = {
  ...strawberry, id: 'yogurt', idealTempC: 4, baseShelfLifeDaysAt0C: { min: 21, mode: 28, max: 35 },
  q10: { min: 2, mode: 2.5, max: 3 }, humidityOptimal: [0, 100], dateType: 'use_by', waterFootprintLPerKg: 1100, status: 'preview',
};

export function makeBatch(over: Partial<Batch> = {}): Batch {
  return {
    id: 'B1', gtin: '00200000000011', lot: 'L1', productId: 'strawberry', origin: 'JO',
    packedAt: new Date(T0).toISOString(), quantityKg: 300, pallets: 1, importerId: 'imp',
    connectivity: 'live', stage: 'warehouse', readings: [], events: [], ...over,
  };
}

/** 56 days of flat-ish weekly sales starting 2026-10-01 (weekday pattern: Thu-Sat peak). */
export function sales(productId: string, base: number, weekendBoost = 0.3) {
  const pts = [];
  for (let i = 0; i < 56; i++) {
    const d = new Date(Date.parse('2026-10-01T00:00:00Z') + i * 86_400_000);
    const dow = d.getUTCDay(); // 4 Thu, 5 Fri, 6 Sat
    const kg = base * (dow >= 4 && dow <= 6 ? 1 + weekendBoost : 1);
    pts.push({ date: d.toISOString().slice(0, 10), kg });
  }
  return { [productId]: pts };
}

export function makeDest(over: Partial<Destination> & { id: string }): Destination {
  return {
    name: { en: over.id, ar: over.id }, type: 'supermarket', minDaysOnArrival: 2, capacityKg: 1000, currentStockKg: 0,
    travelHours: 2, salesHistory: sales('strawberry', 100), acceptsUseBy: true, priceFactor: 1, ...over,
  };
}

export function sl(over: Partial<ShelfLifeResult> = {}): ShelfLifeResult {
  return { p10: 3, p50: 3.5, p90: 4, confidence: 'high', label: 'yellow', safe: true, reasons: [], ...over };
}
