// Every engine constant lives here, each with its source or rationale. Owner: chat 2.
// Values marked "estimate" are engineering judgement for the prototype, not literature.
import type { DestinationType, Range3 } from '../types';

// ---------------------------------------------------------------------------
// 1. Product calibration (mirrored in src/data/products.json; a test keeps them in sync)
// ---------------------------------------------------------------------------

/*
 * STRAWBERRY Q10 DERIVATION (UC Davis Postharvest Technology Center, "Strawberry: Recommendations
 * for Maintaining Postharvest Quality"; USDA Agriculture Handbook 66, 2016, "Strawberry").
 *
 * Respiration (ml CO2 / kg / h):  0 C: 6-10   10 C: 25-50   20 C: 50-100
 * Deterioration rate is taken proportional to respiration (standard postharvest assumption).
 *
 * Q10 over 0 -> 20 C:  Q10 = (R20 / R0)^(10/20) = sqrt(R20 / R0)
 *   lowest ratio   R20/R0 = 50 / 10  = 5.0   -> Q10 = sqrt(5.0)  = 2.24  (min)
 *   midpoint ratio R20/R0 = 75 / 8   = 9.4   -> Q10 = sqrt(9.4)  = 3.06
 *   highest ratio  R20/R0 = 100 / 6  = 16.7  -> Q10 = sqrt(16.7) = 4.08  (max)
 * Cross-check: UC Davis states room temperature deteriorates "about 10x faster than 0 C"
 *   -> Q10 = sqrt(10) = 3.16. Mode = 3.1 (between the respiration midpoint and the 10x rule).
 * Note: the 0 -> 10 C step alone gives Q10 of 2.5-8.3 (strawberry is most temperature-sensitive near 0 C);
 * a single Q10 over 0-20 C is a deliberate simplification documented in docs/model.md.
 *
 * Base shelf life at 0 C, 90-95% RH: USDA HB66 / UC Davis give roughly 5-10 days (about 7 days typical).
 */
export const STRAWBERRY_Q10: Range3 = { min: 2.2, mode: 3.1, max: 4.1 };
export const STRAWBERRY_BASE_DAYS_0C: Range3 = { min: 5, mode: 7, max: 10 };

export interface ProductCalibration {
  idealTempC: number;
  /** Base shelf life at the reference (ideal) temperature, days. */
  baseShelfLifeDays: Range3;
  q10: Range3;
  humidityOptimal: [number, number];
  /** L/kg, Mekonnen & Hoekstra. */
  waterFootprintLPerKg: number;
  /** Severe-excursion safety gate (continuous time above threshold). */
  severeExcursion: { aboveC: number; forHours: number };
}

export const PRODUCT_CALIBRATION: Record<string, ProductCalibration> = {
  strawberry: {
    // UC Davis Postharvest: ideal 0 C, 90-95% RH.
    idealTempC: 0,
    baseShelfLifeDays: STRAWBERRY_BASE_DAYS_0C,
    q10: STRAWBERRY_Q10,
    humidityOptimal: [90, 95],
    // TODO-VERIFY: Mekonnen & Hoekstra 2011 (HESS 15:1577) strawberry value not confirmed in one lookup
    // (a figure of 347 L/kg is widely quoted but unverified here). Using the paper's global FRUIT average
    // (~962 m3/t = 962 L/kg) until verified against the paper's crop table.
    waterFootprintLPerKg: 962,
    // Estimate: >30 C for more than 4 h continuously (Qatar port tarmac) -> quality/safety gate.
    severeExcursion: { aboveC: 30, forHours: 4 },
  },
  lettuce: {
    // PREVIEW, estimated. USDA HB66 lettuce: 0 C, 98-100% RH, ~2-3 weeks storage.
    idealTempC: 0,
    baseShelfLifeDays: { min: 12, mode: 16, max: 21 },
    // Estimate from typical leafy-green respiration roughly tripling per 10 C.
    q10: { min: 2.0, mode: 2.8, max: 3.6 },
    humidityOptimal: [95, 100],
    // Mekonnen & Hoekstra 2011 lettuce global average 237 L/kg (preview, estimated - not re-verified).
    waterFootprintLPerKg: 237,
    severeExcursion: { aboveC: 30, forHours: 4 },
  },
  yogurt: {
    // PREVIEW, estimated. Chilled dairy held at 4 C; typical labelled life 3-5 weeks.
    // For yogurt the "AtTref" base shelf life is at 4 C (its ideal), stored in the baseShelfLifeDaysAt0C field.
    idealTempC: 4,
    baseShelfLifeDays: { min: 21, mode: 28, max: 35 },
    q10: { min: 2.0, mode: 2.5, max: 3.0 },
    // Packaged product: humidity does not affect it.
    humidityOptimal: [0, 100],
    // Mekonnen & Hoekstra 2012 (animal products) milk ~1020 L/kg; yogurt slightly higher (preview, estimated).
    waterFootprintLPerKg: 1100,
    // Estimate: chilled dairy above 20 C for more than 2 h -> unsafe (stricter than produce).
    severeExcursion: { aboveC: 20, forHours: 2 },
  },
};

/** Fallback gate for products without a calibration entry. Estimate. */
export const DEFAULT_SEVERE_EXCURSION = { aboveC: 30, forHours: 4 };

// ---------------------------------------------------------------------------
// 2. Shelf-life model
// ---------------------------------------------------------------------------

export const SHELF_LIFE = {
  /** Monte Carlo draws (seeded). */
  samples: 500,
  /** Default PRNG seed (deterministic output for the demo). Same as the data generator. */
  seed: 20261205,
  /**
   * Temperature assumed for time with no readings (gaps, or packing -> first reading),
   * as an offset above the product's ideal temperature. Estimate: conservative "poorly chilled".
   */
  unknownTempOffsetC: 4,
  /** A gap between readings longer than this (hours) is reported as data_gap. */
  dataGapHours: 2,
  /** Excursion reporting threshold: degrees above ideal that count as a temperature excursion. */
  excursionAboveIdealC: 8,
};

/**
 * Humidity modifier (multiplies the temperature spoilage rate for each reading). Simple by design.
 * - Below the optimal RH range: water loss / shrivel. +2.5% rate per %RH below the range minimum,
 *   capped at x1.6. Estimate, consistent with UC Davis/HB66 guidance that low RH accelerates weight loss
 *   (strawberries visibly shrivel at about 6% weight loss).
 * - Above 98% RH (and above the product's optimal max) for at least 6 h in a row: condensation / mould risk,
 *   x1.25 for those readings. Estimate.
 */
export const HUMIDITY = {
  lowPenaltyPerPct: 0.025,
  lowPenaltyMax: 1.6,
  condensationRh: 98,
  condensationMinHours: 6,
  condensationFactor: 1.25,
  /** Only report humidity_low for readings at least this many %RH below the range (penalty still applies). */
  reportDeficitPct: 5,
};

/** Freshness label thresholds on p10 days left (conservative). */
export const FRESHNESS = { greenMinP10: 4, yellowMinP10: 1.5 };

/** Confidence from relative spread (p90 - p10) / p50. Estimate, tuned on the simulated data. */
export const CONFIDENCE = { highMaxSpread: 0.75, mediumMaxSpread: 1.25 };

// ---------------------------------------------------------------------------
// 3. Demand forecast (additive Holt-Winters)
// ---------------------------------------------------------------------------

export const DEMAND = {
  /** Weekly season (Qatar weekend Fri/Sat). */
  seasonLength: 7,
  alphaGrid: [0.1, 0.2, 0.3, 0.5],
  betaGrid: [0, 0.05, 0.1],
  gammaGrid: [0.05, 0.1, 0.2, 0.3],
  /** Damped trend so short history cannot explode the forecast. */
  trendDamping: 0.9,
  /** z for an ~80% prediction interval. */
  intervalZ: 1.2816,
};

// ---------------------------------------------------------------------------
// 4. Routing
// ---------------------------------------------------------------------------

export const ROUTING = {
  /**
   * Last-mile transport temperature. null = assume ideal cold transport (product ideal temp),
   * so travel consumes exactly travelHours/24 days of shelf life.
   */
  lastMileTempC: null as number | null,
  /** Score weights (sum to 1). */
  weights: { sellThrough: 0.4, tier: 0.3, capacity: 0.15, travel: 0.15 },
  /** Destination tier preference: full-price retail first, rescue last. */
  tier: { supermarket: 1, grocery: 0.85, restaurant: 0.75, discount: 0.5, rescue: 0.1 } as Record<DestinationType, number>,
  /** Travel time that scores 0 on the travel component. */
  maxTravelHours: 12,
  /** Days of demand counted for sell-through (capped by days left on arrival). */
  maxSellWindowDays: 7,
  /** Share of existing stock assumed to compete with the new batch for the same demand. Estimate. */
  stockCompeteFraction: 0.5,
  /** Allocations smaller than this are not worth a truck. Estimate. */
  minAllocationKg: 25,
  /** Sell-through reason bands. */
  highDemandSellThrough: 0.8,
  lowDemandSellThrough: 0.4,
};

/**
 * Discount markdown table: days left on arrival (p50) -> suggested price as a fraction of full retail.
 * First row whose minDays <= days applies. Estimate in line with common fresh-produce markdown practice.
 */
export const MARKDOWN_TABLE: { minDays: number; priceFactor: number }[] = [
  { minDays: 4, priceFactor: 0.8 },
  { minDays: 2, priceFactor: 0.7 },
  { minDays: 1, priceFactor: 0.5 },
  { minDays: 0, priceFactor: 0.4 },
];
