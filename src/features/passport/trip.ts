// Pure trip analytics for the passport UI (no React). Owner: chat 4.
// Not the shelf-life model: only descriptive stats of the logged trace.
import type { Batch, ProductProfile, Reading } from '../../types';

/** Ideal cold-chain band around the product's ideal temperature (display + trip stats only). */
export function idealBand(product: ProductProfile) {
  return { lo: product.idealTempC - 1, hi: product.idealTempC + 4 };
}

export interface Excursion {
  start: number;
  end: number;
  maxTemp: number;
}

export interface TripStats {
  durationH: number;
  hoursTooWarm: number;
  hoursTooCold: number;
  hoursHumidityOff: number;
  maxTemp: number;
  maxTempAt: number;
  minTemp: number;
  avgTemp: number;
  excursions: Excursion[];
}

export interface ChartPoint {
  ts: number;
  temp: number;
  rh: number;
  /** temp only while (or adjacent to) a too-warm reading, else null: drawn as a red overlay. */
  warm: number | null;
}

const ts = (r: Reading) => Date.parse(r.t);

export function computeTripStats(readings: Reading[], product: ProductProfile): TripStats {
  const { lo, hi } = idealBand(product);
  const [rhLo, rhHi] = product.humidityOptimal;
  let warm = 0, cold = 0, rhOff = 0, sum = 0;
  let maxTemp = -Infinity, maxTempAt = 0, minTemp = Infinity;
  const excursions: Excursion[] = [];
  let open: Excursion | null = null;

  readings.forEach((r, i) => {
    const next = readings[i + 1];
    const stepH = next ? (ts(next) - ts(r)) / 3_600_000 : 0.25;
    sum += r.tempC;
    if (r.tempC > maxTemp) { maxTemp = r.tempC; maxTempAt = ts(r); }
    if (r.tempC < minTemp) minTemp = r.tempC;
    if (r.tempC < lo) cold += stepH;
    if (r.rh < rhLo || r.rh > rhHi) rhOff += stepH;
    if (r.tempC > hi) {
      warm += stepH;
      if (open) { open.end = ts(r) + stepH * 3_600_000; open.maxTemp = Math.max(open.maxTemp, r.tempC); }
      else open = { start: ts(r), end: ts(r) + stepH * 3_600_000, maxTemp: r.tempC };
    } else if (open) {
      excursions.push(open);
      open = null;
    }
  });
  if (open) excursions.push(open);

  const first = readings[0];
  const last = readings[readings.length - 1];
  return {
    durationH: first && last ? (ts(last) - ts(first)) / 3_600_000 : 0,
    hoursTooWarm: warm,
    hoursTooCold: cold,
    hoursHumidityOff: rhOff,
    maxTemp: readings.length ? maxTemp : 0,
    maxTempAt,
    minTemp: readings.length ? minTemp : 0,
    avgTemp: readings.length ? sum / readings.length : 0,
    excursions,
  };
}

export function chartPoints(readings: Reading[], product: ProductProfile): ChartPoint[] {
  const { hi } = idealBand(product);
  const hot = readings.map((r) => r.tempC > hi);
  return readings.map((r, i) => ({
    ts: ts(r),
    temp: Math.round(r.tempC * 10) / 10,
    rh: Math.round(r.rh),
    warm: hot[i] || hot[i - 1] || hot[i + 1] ? Math.round(r.tempC * 10) / 10 : null,
  }));
}

/** Events with risk for the cold chain, used to explain what reduced shelf life. */
export const riskyEvents = new Set(['door_open', 'reefer_failure', 'port_delay']);

export function batchRiskEvents(batch: Batch) {
  return batch.events.filter((e) => riskyEvents.has(e.type));
}
