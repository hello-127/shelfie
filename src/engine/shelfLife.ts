// Shelf-life model: temperature-time integration (Q10 / square-root) + humidity modifier + Monte Carlo uncertainty,
// corrected by the Python-trained ML models where their training data applies (src/engine/ml/adjust.ts).
// See docs/model.md for the full description, sources and limits.
import type { Confidence, FreshnessLabel, ProductProfile, Reading, ReasonCode, ShelfLifeResult } from '../types';
import { mlGrowthRate } from './ml';
import { fruitRiskCounts, fruitRiskMultiplier, meatEpisodes } from './ml/adjust';
import {
  CONFIDENCE, DEFAULT_SEVERE_EXCURSION, FRESHNESS, HUMIDITY, PRODUCT_CALIBRATION, SHELF_LIFE,
} from './constants';
import { DAY_MS, HOUR_MS, mulberry32, quantileSorted, round1, round2, triangular } from './random';

export interface PredictOptions {
  /** Evaluate at this time (ISO). Default: last reading. Readings after it are ignored. */
  at?: string;
  /** Monte Carlo samples. Default 500. */
  samples?: number;
  seed?: number;
  /** Added by chat 2: packing time (ISO). Time before the first reading is integrated at the "unknown" temperature. */
  packedAt?: string;
  /** Added by chat 2: explicit use-by date (ISO). Default for use_by products: packedAt (or first reading) + mode base life. */
  useBy?: string;
  /** Added by chat 2: assumed storage temperature from now on. Default: product ideal temperature. */
  storageTempC?: number;
}

/** One integration segment: duration (days), scaled temperature x = (T - Tref)/10, humidity factor. */
interface Segment {
  dtDays: number;
  x: number;
  hum: number;
  /** Hours covered by the meat model: the formula is replaced by the model's bacteria growth. */
  ai?: boolean;
}

/** Humidity multiplier for one reading (condensation handled separately as it needs run length). */
export function humidityLowFactor(rh: number, optimal: [number, number]): number {
  const deficit = optimal[0] - rh;
  if (deficit <= 0) return 1;
  return Math.min(HUMIDITY.lowPenaltyMax, 1 + HUMIDITY.lowPenaltyPerPct * deficit);
}

export function freshnessLabel(p10: number, safe = true): FreshnessLabel {
  if (!safe) return 'red';
  if (p10 >= FRESHNESS.greenMinP10) return 'green';
  if (p10 >= FRESHNESS.yellowMinP10) return 'yellow';
  return 'red';
}

export function confidenceFromSpread(p10: number, p50: number, p90: number): Confidence {
  const spread = (p90 - p10) / Math.max(p50, 0.5);
  if (spread <= CONFIDENCE.highMaxSpread) return 'high';
  if (spread <= CONFIDENCE.mediumMaxSpread) return 'medium';
  return 'low';
}

/** Longest continuous run (hours) with temperature strictly above `aboveC`. */
export function longestRunAboveHours(readings: Reading[], aboveC: number, endMs?: number): { hours: number; maxTempC: number } {
  let best = 0;
  let run = 0;
  let maxTempC = -Infinity;
  for (let i = 0; i < readings.length; i++) {
    const r = readings[i]!;
    const next = readings[i + 1];
    const t0 = Date.parse(r.t);
    const t1 = next ? Date.parse(next.t) : (endMs ?? t0);
    if (r.tempC > aboveC) {
      run += Math.max(0, t1 - t0) / HOUR_MS;
      best = Math.max(best, run);
      maxTempC = Math.max(maxTempC, r.tempC);
    } else run = 0;
  }
  return { hours: best, maxTempC };
}

export function predictShelfLife(readingsIn: Reading[], product: ProductProfile, opts: PredictOptions = {}): ShelfLifeResult {
  const cal = PRODUCT_CALIBRATION[product.id];
  const tRef = product.idealTempC;
  const samples = Math.max(20, opts.samples ?? SHELF_LIFE.samples);
  const reasons: ReasonCode[] = [];

  // --- readings up to `at`, sorted ---
  let readings = [...readingsIn].sort((a, b) => Date.parse(a.t) - Date.parse(b.t));
  const atMsOpt = opts.at ? Date.parse(opts.at) : undefined;
  if (atMsOpt !== undefined) readings = readings.filter((r) => Date.parse(r.t) <= atMsOpt);
  const first = readings[0];
  const last = readings[readings.length - 1];
  const packedMs = opts.packedAt ? Date.parse(opts.packedAt) : first ? Date.parse(first.t) : undefined;
  const atMs = atMsOpt ?? (last ? Date.parse(last.t) : packedMs);

  // --- build integration segments ---
  const unknownX = SHELF_LIFE.unknownTempOffsetC / 10; // (T_unknown - Tref) / 10
  const segs: Segment[] = [];
  let aiMeatFrac = 0; // share of shelf life used in hot spells, from the meat model
  let gapHours = 0;
  if (!first) {
    reasons.push({ code: 'no_readings' });
    if (packedMs !== undefined && atMs !== undefined && atMs > packedMs) {
      gapHours += (atMs - packedMs) / HOUR_MS;
      segs.push({ dtDays: (atMs - packedMs) / DAY_MS, x: unknownX, hum: 1 });
    }
  } else {
    const firstMs = Date.parse(first.t);
    if (packedMs !== undefined && firstMs > packedMs) {
      gapHours += (firstMs - packedMs) / HOUR_MS;
      segs.push({ dtDays: (firstMs - packedMs) / DAY_MS, x: unknownX, hum: 1 });
    }
    // condensation: readings inside a run (rh > 98 and above optimal max) lasting >= minHours
    const condMask = condensationMask(readings, product.humidityOptimal, atMs);
    // ML: hot spells for meat (model replaces formula), fruit risk per reading (model speeds up the clock).
    const episodes = meatEpisodes(product.id, readings, atMs);
    const inEpisode = new Array<boolean>(readings.length).fill(false);
    for (const e of episodes) {
      for (let k = e.from; k <= e.to; k++) inEpisode[k] = true;
      aiMeatFrac += e.fracUsed;
    }
    let fruitHours = 0;
    let fruitMaxP = 0;
    let lowHours = 0;
    let condHours = 0;
    let warmHours = 0;
    let maxTemp = -Infinity;
    readings.forEach((r, i) => {
      const t0 = Date.parse(r.t);
      const next = readings[i + 1];
      const t1 = next ? Date.parse(next.t) : (atMs ?? t0);
      let dtH = Math.max(0, t1 - t0) / HOUR_MS;
      // long gap: first `dataGapHours` at the last seen temperature, the rest at max(last, unknown)
      if (dtH > SHELF_LIFE.dataGapHours) {
        const extra = dtH - SHELF_LIFE.dataGapHours;
        gapHours += extra;
        segs.push({ dtDays: extra / 24, x: Math.max((r.tempC - tRef) / 10, unknownX), hum: 1 });
        dtH = SHELF_LIFE.dataGapHours;
      }
      let hum = humidityLowFactor(r.rh, product.humidityOptimal);
      if (product.humidityOptimal[0] - r.rh >= HUMIDITY.reportDeficitPct) lowHours += dtH;
      if (condMask[i]) {
        hum *= HUMIDITY.condensationFactor;
        condHours += dtH;
      }
      const fr = fruitRiskMultiplier(product.id, r.tempC, r.rh);
      if (fr) {
        hum *= fr.m;
        if (fruitRiskCounts(fr.pBad)) { fruitHours += dtH; fruitMaxP = Math.max(fruitMaxP, fr.pBad); }
      }
      if (r.tempC > tRef + SHELF_LIFE.excursionAboveIdealC) warmHours += dtH;
      maxTemp = Math.max(maxTemp, r.tempC);
      segs.push({ dtDays: dtH / 24, x: (r.tempC - tRef) / 10, hum, ai: inEpisode[i] });
    });
    if (fruitHours > 0) reasons.push({ code: 'ml_fruit_risk', params: { hours: round1(fruitHours), pct: Math.round(fruitMaxP * 100) } });
    if (episodes.length) {
      const mid = rateFunction(product, 0.5);
      const formulaDays = segs.filter((g) => g.ai).reduce((a, g) => a + g.dtDays * mid(g.x) * g.hum, 0);
      const e0 = episodes.reduce((a, e) => (e.hours > a.hours ? e : a));
      reasons.push({ code: 'ml_meat_bacteria', params: {
        hours: round1(episodes.reduce((a, e) => a + e.hours, 0)), from: round1(e0.tvcStart), to: round1(e0.tvcEnd),
        pct: Math.round(aiMeatFrac * 100), formulaPct: Math.round((formulaDays / product.baseShelfLifeDaysAt0C.mode) * 100),
      } });
    }
    if (warmHours > 0) reasons.push({ code: 'temp_excursion', params: { hours: round1(warmHours), maxTempC: round1(maxTemp) } });
    if (lowHours >= 1) reasons.push({ code: 'humidity_low', params: { hours: round1(lowHours) } });
    if (condHours > 0) reasons.push({ code: 'condensation_risk', params: { hours: round1(condHours) } });
  }
  if (gapHours > SHELF_LIFE.dataGapHours) reasons.push({ code: 'data_gap', params: { hours: round1(gapHours) } });

  // --- use-by ---
  const isUseBy = product.dateType === 'use_by';
  const useByMs = opts.useBy
    ? Date.parse(opts.useBy)
    : isUseBy && packedMs !== undefined
      ? packedMs + (product.useByDays ?? product.baseShelfLifeDaysAt0C.mode) * DAY_MS
      : undefined;
  const daysToUseBy = useByMs !== undefined && atMs !== undefined ? (useByMs - atMs) / DAY_MS : undefined;

  // --- Monte Carlo over the kinetic parameter (Q10 or Tmin) and base shelf life ---
  const rand = mulberry32(opts.seed ?? SHELF_LIFE.seed);
  const storeX = ((opts.storageTempC ?? tRef) - tRef) / 10;
  const left: number[] = new Array(samples);
  const consumed: number[] = new Array(samples);
  for (let s = 0; s < samples; s++) {
    const rate = rateFunction(product, rand());
    const base = triangular(product.baseShelfLifeDaysAt0C, rand());
    let usedDays = 0; // equivalent days at Tref
    for (const g of segs) if (!g.ai) usedDays += g.dtDays * rate(g.x) * g.hum;
    usedDays += aiMeatFrac * base;
    const frac = usedDays / base;
    let days = ((1 - frac) * base) / Math.max(rate(storeX), 1e-6);
    if (daysToUseBy !== undefined) days = Math.min(days, daysToUseBy);
    left[s] = days;
    consumed[s] = frac;
  }
  left.sort((a, b) => a - b);
  consumed.sort((a, b) => a - b);
  const rawP10 = quantileSorted(left, 0.1);
  const rawP50 = quantileSorted(left, 0.5);
  const rawP90 = quantileSorted(left, 0.9);

  // --- safety gate ---
  let safe = true;
  const gate = cal?.severeExcursion ?? DEFAULT_SEVERE_EXCURSION;
  const run = longestRunAboveHours(readings, gate.aboveC, atMs);
  if (run.hours > gate.forHours) {
    safe = false;
    reasons.unshift({ code: 'severe_excursion', params: { hours: round1(run.hours), aboveC: gate.aboveC, maxTempC: round1(run.maxTempC), limitHours: gate.forHours } });
  }
  if (isUseBy && daysToUseBy !== undefined && daysToUseBy <= 0) {
    safe = false;
    reasons.unshift({ code: 'use_by_passed', params: { useBy: new Date(useByMs!).toISOString() } });
  }
  if (rawP90 <= 0) {
    safe = false;
    reasons.unshift({ code: 'expired' });
  }

  const p10 = round1(Math.max(0, rawP10));
  const p50 = round1(Math.max(0, rawP50));
  const p90 = round1(Math.max(0, rawP90));
  const confidence: Confidence = !first ? 'low' : confidenceFromSpread(rawP10, rawP50, rawP90);
  return {
    p10, p50, p90, confidence,
    label: freshnessLabel(p10, safe),
    safe,
    reasons,
    consumedFraction: round2(quantileSorted(consumed, 0.5)),
    asOf: atMs !== undefined ? new Date(atMs).toISOString() : undefined,
    useBy: useByMs !== undefined ? new Date(useByMs).toISOString() : undefined,
  };
}

/**
 * Relative spoilage rate as a function of x = (T - Tideal) / 10, for one Monte Carlo draw `u` in [0,1).
 * 1 at the ideal temperature. Chilling injury (if set) multiplies the rate below its threshold.
 */
export function rateFunction(product: ProductProfile, u: number): (x: number) => number {
  const tRef = product.idealTempC;
  const k = product.kinetics ?? { model: 'q10' as const };
  let base: (tC: number) => number;
  if (k.model === 'q10') {
    const lnQ = Math.log(triangular(product.q10, u));
    base = (tC) => Math.exp(lnQ * ((tC - tRef) / 10));
  } else if (k.model === 'sqrt') {
    const tMin = triangular(k.tMinC, u);
    base = (tC) => (tC <= tMin ? 0 : ((tC - tMin) / (tRef - tMin)) ** 2);
  } else {
    // Trained model: mu(T) / mu(Tref). The draw shifts temperature by the model's Tmin uncertainty band (small).
    const shift = triangular(k.tMinC, u) - k.tMinC.mode;
    const ref = Math.max(mlGrowthRate(k.modelId, tRef - shift), 1e-6);
    base = (tC) => Math.max(0, mlGrowthRate(k.modelId, tC - shift)) / ref;
  }
  const chill = product.chilling;
  return (x) => {
    const tC = tRef + 10 * x;
    const r = base(tC);
    return chill && tC < chill.belowC ? r * chill.factor : r;
  };
}

function condensationMask(readings: Reading[], optimal: [number, number], endMs?: number): boolean[] {
  const mask = new Array<boolean>(readings.length).fill(false);
  const wet = (rh: number) => rh > HUMIDITY.condensationRh && rh > optimal[1];
  let i = 0;
  while (i < readings.length) {
    if (!wet(readings[i]!.rh)) { i++; continue; }
    let j = i;
    while (j + 1 < readings.length && wet(readings[j + 1]!.rh)) j++;
    const start = Date.parse(readings[i]!.t);
    const nextAfter = readings[j + 1];
    const end = nextAfter ? Date.parse(nextAfter.t) : (endMs ?? Date.parse(readings[j]!.t));
    if ((end - start) / HOUR_MS >= HUMIDITY.condensationMinHours) for (let k = i; k <= j; k++) mask[k] = true;
    i = j + 1;
  }
  return mask;
}
