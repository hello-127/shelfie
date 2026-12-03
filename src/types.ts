// Shared domain types for Shelfie. Owner: chat 1. Other chats may ADD types, not restructure.

export type Lang = 'en' | 'ar';
export interface Localized {
  en: string;
  ar: string;
}

/** Triangular-style parameter: min / most likely / max. */
export interface Range3 {
  min: number;
  mode: number;
  max: number;
}

export type DateType = 'best_before' | 'use_by';

export interface ProductProfile {
  id: string;
  name: Localized;
  /** GS1 GTIN-14 (demo identifier, not registered). */
  gtin: string;
  idealTempC: number;
  baseShelfLifeDaysAt0C: Range3;
  q10: Range3;
  /** Optimal relative humidity range, percent [min, max]. */
  humidityOptimal: [number, number];
  dateType: DateType;
  waterFootprintLPerKg: number;
  status: 'full' | 'preview';
  sources: string[];
  /** Added by chat 6: how spoilage speed depends on temperature. Default q10. */
  kinetics?: Kinetics;
  /** Added by chat 6: labelled use-by, days after packing (use_by products). Default baseShelfLifeDaysAt0C.mode. */
  useByDays?: number;
  /** Added by chat 6: chilling injury (e.g. tomato): below `belowC` the spoilage rate is multiplied by `factor`. */
  chilling?: { belowC: number; factor: number };
  /** Added by chat 6: food category in the team's shelf-life matrix (src/data/foodMatrix.ts). */
  categoryId?: string;
}

/**
 * Added by chat 6. Temperature dependence of the spoilage rate, relative to the ideal temperature:
 * - q10: rate = Q10^((T - Tideal) / 10)  (produce respiration).
 * - sqrt: Ratkowsky square-root model for bacterial growth, rate = ((T - Tmin) / (Tideal - Tmin))^2, 0 below Tmin.
 * - ml: a trained model (src/engine/ml) predicts the growth rate at T; rate = mu(T) / mu(Tideal).
 */
export type Kinetics =
  | { model: 'q10' }
  | { model: 'sqrt'; tMinC: Range3 }
  | { model: 'ml'; modelId: string; tMinC: Range3 };

export interface Reading {
  /** ISO timestamp */
  t: string;
  tempC: number;
  /** Relative humidity, percent */
  rh: number;
}

export type BatchEventType =
  | 'packed'
  | 'precooled'
  | 'departed'
  | 'arrived_port'
  | 'customs_cleared'
  | 'arrived_warehouse'
  | 'dispatched'
  | 'door_open'
  | 'reefer_failure'
  | 'port_delay';

export interface BatchEvent {
  t: string;
  type: BatchEventType;
  place?: string;
  note?: string;
}

export type BatchStage = 'in_transit' | 'at_port' | 'warehouse' | 'dispatched';
export type Connectivity = 'live' | 'store_and_forward';

export interface Batch {
  id: string;
  gtin: string;
  lot: string;
  productId: string;
  origin: string;
  packedAt: string;
  quantityKg: number;
  pallets: number;
  importerId: string;
  plannedDestinationId?: string;
  connectivity: Connectivity;
  stage: BatchStage;
  readings: Reading[];
  events: BatchEvent[];
  /** Scenario tag from the generator, for demos/tests only (never shown as truth). */
  scenario?: 'excellent' | 'good' | 'average' | 'bad' | 'unsafe';
}

export type DestinationType = 'supermarket' | 'discount' | 'restaurant' | 'grocery' | 'rescue';

export interface SalesPoint {
  date: string; // YYYY-MM-DD
  kg: number;
}

export interface Destination {
  id: string;
  name: Localized;
  type: DestinationType;
  minDaysOnArrival: number;
  capacityKg: number;
  currentStockKg: number;
  travelHours: number;
  /** productId -> daily sales history */
  salesHistory: Record<string, SalesPoint[]>;
  acceptsUseBy: boolean;
  /** Price multiplier vs. full retail (1 = full price). Discount shops < 1. */
  priceFactor?: number;
}

// ---------- Engine result types ----------

export type FreshnessLabel = 'green' | 'yellow' | 'red';
export type Confidence = 'high' | 'medium' | 'low';

/** Reason codes are translated in the UI (never hard-coded sentences). */
export interface ReasonCode {
  code: string;
  params?: Record<string, string | number>;
}

export interface ShelfLifeResult {
  /** Remaining days, percentiles */
  p10: number;
  p50: number;
  p90: number;
  confidence: Confidence;
  label: FreshnessLabel;
  safe: boolean;
  reasons: ReasonCode[];
  /** Added by chat 2: fraction of base shelf life consumed (median draw), 0..1+. */
  consumedFraction?: number;
  /** Added by chat 2: time the prediction refers to (ISO). */
  asOf?: string;
  /** Added by chat 2: use-by date (ISO) for use_by products. */
  useBy?: string;
}

export interface DemandForecast {
  destinationId: string;
  productId: string;
  /** Forecast kg per day for the next N days */
  dailyKg: number[];
  totalKg: number;
  /** Added by chat 2: ~80% prediction interval per day. */
  lowerKg?: number[];
  upperKg?: number[];
  /** Added by chat 2: first forecast date (YYYY-MM-DD). */
  startDate?: string;
  method?: 'holt_winters' | 'mean' | 'none';
}

export type RouteDecision = 'supermarket' | 'discount' | 'rescue' | 'blocked';
/** Added by chat 2. */
export type RouteStatus = 'recommended' | 'possible' | 'rejected';

export interface RouteOption {
  destinationId: string | null;
  decision: RouteDecision;
  score: number;
  daysLeftOnArrival: number;
  allocatedKg: number;
  /** Suggested price as fraction of full retail (discount option). */
  priceFactor?: number;
  feasible: boolean;
  reasons: ReasonCode[];
  /** Added by chat 2: recommended (gets kg) / possible (feasible, no kg) / rejected (hard filter). */
  status?: RouteStatus;
  /** Added by chat 2: discount markdown, percent off full price. */
  markdownPct?: number;
  /** Added by chat 2: expected sell-through 0..1 used in the score. */
  expectedSellThrough?: number;
  /** Added by chat 2: p10 days left on arrival (the value used for the hard filter). */
  daysLeftOnArrivalP10?: number;
}

export interface RoutingResult {
  batchId: string;
  recommended: RouteOption;
  alternatives: RouteOption[];
  reasons: ReasonCode[];
  generatedAt: string;
  /** Added by chat 2: every option that receives kg (split allocation), highest score first. */
  allocations?: RouteOption[];
  /** Added by chat 2: kg no destination could take. */
  unallocatedKg?: number;
}

export interface ImpactSummary {
  kgSaved: number;
  kgRescued: number;
  kgDiscounted: number;
  waterSavedL: number;
  batchesRouted: number;
  /** Added by chat 2: kg moved away from a planned destination that would reject it. */
  kgRerouted?: number;
  /** Added by chat 2: per productId breakdown. */
  perProduct?: Record<string, ProductImpact>;
}

/** Added by chat 2. */
export interface ProductImpact {
  kgSaved: number;
  kgRescued: number;
  kgDiscounted: number;
  kgRerouted: number;
  waterSavedL: number;
}

export interface Alert {
  batchId: string;
  severity: 'info' | 'warning' | 'critical';
  code: string;
  params?: Record<string, string | number>;
  t: string;
}

export type Role = 'importer' | 'warehouse' | 'retailer' | 'rescue' | 'public';

export interface ScanEvent {
  batchId: string;
  role: Role;
  place: string;
  time: string;
  flag?: string;
}
