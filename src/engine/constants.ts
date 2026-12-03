// Every engine constant lives here, each with its source or rationale. Owner: chat 2.
// Values marked "estimate" are engineering judgement for the prototype, not literature.
import type { DestinationType, Kinetics, Range3 } from '../types';

// ---------------------------------------------------------------------------
// 1. Product calibration (mirrored in src/data/products.json; a test keeps them in sync)
// ---------------------------------------------------------------------------

/*
 * CHICKEN (chilled raw poultry, tray-packed). Spoilage = growth of spoilage bacteria (mainly Pseudomonas spp.).
 * Temperature dependence: Ratkowsky square-root model (Ratkowsky et al. 1982, J. Bacteriol. 149:1-5):
 *   sqrt(mu_max) = b (T - Tmin)  =>  relative rate vs the ideal temperature = ((T - Tmin) / (Tideal - Tmin))^2.
 * Tmin -9 / -7 / -5 C: typical range reported for psychrotrophic spoilage bacteria on chilled meat and poultry
 *   (estimate; replaced by the model trained on ComBase growth records once that file is available: scripts/train-chicken.ts).
 * Base shelf life at 0 C 7 / 9 / 12 days: estimate; with Tmin -7 C it gives about 4 days at 4 C, in line with
 *   common guidance for raw chilled chicken.
 * Ideal temperature 0 C (team matrix: -1 to 2 C). Use-by printed 10 days after packing (estimate).
 * Safety gate: above 8 C for more than 4 h (UK Food Standards Agency chill-control guidance: 8 C legal limit,
 *   one period of up to 4 h out of temperature control).
 */
export const CHICKEN_TMIN_C: Range3 = { min: -9, mode: -7, max: -5 };

/*
 * TOMATO (ripening, light-red to red), best before.
 * Q10 1.9 / 2.2 / 2.6: centred on 2.18, the Q10 measured for tomato soluble-solids change
 *   (Rona Teknik Pertanian 2019, DOAJ 7f52c18003ad4586a7b498c3da6c95f3).
 * Ideal 10 C, 85-95 % RH: USDA Agriculture Handbook 66 (ripe tomatoes 7-10 C; mature-green 12.5 C) and
 *   Western Australia DPIRD storage table (85-95 % RH). Team matrix: 7-13 C for climacteric fruit.
 * Base life at 10 C 6 / 9 / 13 days: estimate from HB66 / DPIRD (firm-ripe 3-7 days to about 2 weeks).
 * Chilling injury: tomatoes are chill-sensitive; below 8 C the spoilage rate is tripled (estimate - injury shows
 *   as pitting and poor ripening after the cold).
 */
export const TOMATO_Q10: Range3 = { min: 1.9, mode: 2.2, max: 2.6 };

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
  kinetics?: Kinetics;
  chilling?: { belowC: number; factor: number };
  useByDays?: number;
}

export const PRODUCT_CALIBRATION: Record<string, ProductCalibration> = {
  chicken: {
    idealTempC: 0,
    baseShelfLifeDays: { min: 7, mode: 9, max: 12 },
    // Not used by the square-root model; kept for the routing last-mile factor if lastMileTempC is set.
    q10: { min: 2.5, mode: 3, max: 3.5 },
    // Tray-packed: only dry air matters a little (surface drying, team matrix).
    humidityOptimal: [70, 100],
    // Mekonnen & Hoekstra 2012 (Ecosystems 15:401), chicken meat global average 4325 L/kg.
    waterFootprintLPerKg: 4325,
    severeExcursion: { aboveC: 8, forHours: 4 },
    kinetics: { model: 'sqrt', tMinC: CHICKEN_TMIN_C },
    useByDays: 10,
  },
  tomato: {
    idealTempC: 10,
    baseShelfLifeDays: { min: 6, mode: 9, max: 13 },
    q10: TOMATO_Q10,
    humidityOptimal: [85, 95],
    // Mekonnen & Hoekstra 2011 (HESS 15:1577), tomato global average 214 L/kg.
    waterFootprintLPerKg: 214,
    // Estimate: above 35 C for more than 6 h (sun-exposed quay) -> unsafe/unsellable.
    severeExcursion: { aboveC: 35, forHours: 6 },
    chilling: { belowC: 8, factor: 3 },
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
  /**
   * Added by chat 6 (team decision): a food rescue partner may take a USE-BY product (e.g. chicken) only if the
   * cold chain was never broken (no temperature excursion) and at least this many days remain before use-by on arrival.
   * Shelfie's sensor record is the proof that makes this donation safe.
   */
  rescueUseByMinDays: 1,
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
