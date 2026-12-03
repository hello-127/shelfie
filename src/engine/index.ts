// Shelfie engine - pure TypeScript, no React. Owner: chat 2.
// "AI predicts, the engine decides, a human approves."
// STUBS: every function returns mock values with the final signature. Chat 2 replaces the bodies.
import type {
  Alert, Batch, DemandForecast, Destination, ImpactSummary, ProductProfile,
  Reading, RouteOption, RoutingResult, ShelfLifeResult,
} from '../types';

export interface PredictOptions {
  /** Evaluate at this time (ISO). Default: last reading. */
  at?: string;
  /** Monte Carlo samples. */
  samples?: number;
  seed?: number;
}

/** Remaining shelf life (days) as p10/p50/p90 from the temperature/humidity history. STUB. */
export function predictShelfLife(_readings: Reading[], _product: ProductProfile, _opts: PredictOptions = {}): ShelfLifeResult {
  return { p10: 4, p50: 6, p90: 8, confidence: 'medium', label: 'green', safe: true, reasons: [{ code: 'stub' }] };
}

/** Daily demand forecast for a product at a destination. STUB. */
export function forecastDemand(destination: Destination, productId: string, horizonDays = 7): DemandForecast {
  const dailyKg = Array.from({ length: horizonDays }, () => 50);
  return { destinationId: destination.id, productId, dailyKg, totalKg: dailyKg.reduce((a, b) => a + b, 0) };
}

export interface RouteContext {
  product: ProductProfile;
  shelfLife: ShelfLifeResult;
  destinations: Destination[];
  now?: string;
}

/** Recommend supermarket / discount (with price) / rescue / blocked using days left ON ARRIVAL. STUB. */
export function routeBatch(batch: Batch, ctx: RouteContext): RoutingResult {
  const first = ctx.destinations[0];
  const option: RouteOption = {
    destinationId: first?.id ?? null,
    decision: 'supermarket',
    score: 1,
    daysLeftOnArrival: ctx.shelfLife.p50,
    allocatedKg: batch.quantityKg,
    feasible: true,
    reasons: [{ code: 'stub' }],
  };
  return { batchId: batch.id, recommended: option, alternatives: [], reasons: [{ code: 'stub' }], generatedAt: ctx.now ?? new Date().toISOString() };
}

/** First-Expired-First-Out ordering (lowest p50 first). STUB: sorts by packedAt. */
export function fefoSort<T extends { batch: Batch; shelfLife?: ShelfLifeResult }>(items: T[]): T[] {
  return [...items].sort((a, b) => a.batch.packedAt.localeCompare(b.batch.packedAt));
}

/** Kg saved + water footprint from approved routings. STUB. */
export function computeImpact(_approved: { batch: Batch; option: RouteOption; product: ProductProfile }[]): ImpactSummary {
  return { kgSaved: 0, kgRescued: 0, kgDiscounted: 0, waterSavedL: 0, batchesRouted: 0 };
}

/** Warning hook for live batches (heat spikes etc.). Unused for now. STUB. */
export function evaluateAlerts(_batch: Batch, _product: ProductProfile): Alert[] {
  return [];
}
