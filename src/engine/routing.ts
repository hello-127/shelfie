// Routing engine: "AI predicts, the engine decides, a human approves".
// Hard filters (safety, days left ON ARRIVAL at p10, capacity, use-by rules) then a weighted score
// (sell-through, tier, capacity fit, travel) and a greedy split allocation. Unsafe batches are NEVER routed.
import type { Batch, Destination, ProductProfile, ReasonCode, RouteDecision, RouteOption, RoutingResult, ShelfLifeResult } from '../types';
import { MARKDOWN_TABLE, ROUTING } from './constants';
import { demandOverDays, forecastDemand } from './demand';
import { clamp, HOUR_MS, round1, round2 } from './random';

export type RoutingConfig = typeof ROUTING;

export interface RouteContext {
  product: ProductProfile;
  shelfLife: ShelfLifeResult;
  destinations: Destination[];
  now?: string;
  /** Added by chat 2: per-destination patches (e.g. the store's destinationOverrides). */
  overrides?: Record<string, Partial<Destination>>;
  /** Added by chat 2: override any routing constant (weights, lastMileTempC, ...). */
  config?: Partial<RoutingConfig>;
}

/** Suggested discount price factor (fraction of full retail) for a number of days left. */
export function markdownPriceFactor(daysLeft: number): number {
  for (const row of MARKDOWN_TABLE) if (daysLeft >= row.minDays) return row.priceFactor;
  return MARKDOWN_TABLE[MARKDOWN_TABLE.length - 1]?.priceFactor ?? 0.4;
}

export function decisionFor(type: Destination['type']): RouteDecision {
  if (type === 'rescue') return 'rescue';
  if (type === 'discount') return 'discount';
  return 'supermarket'; // supermarket, grocery, restaurant = full-price outlets
}

/** Days of shelf life consumed by the last-mile trip (1 day per day of travel at ideal temperature). */
export function travelDays(travelHours: number, product: ProductProfile, cfg: RoutingConfig = ROUTING): number {
  const factor = cfg.lastMileTempC === null ? 1 : product.q10.mode ** ((cfg.lastMileTempC - product.idealTempC) / 10);
  return (travelHours / 24) * factor;
}

interface Working {
  option: RouteOption;
  dest: Destination;
  capLeft: number;
  sellableKg: number;
}

export function routeBatch(batch: Batch, ctx: RouteContext): RoutingResult {
  const cfg: RoutingConfig = { ...ROUTING, ...ctx.config };
  const { product, shelfLife: sl } = ctx;
  const generatedAt = ctx.now ?? sl.asOf ?? new Date().toISOString();
  const nowMs = Date.parse(generatedAt);
  const qty = batch.quantityKg;
  const isUseBy = product.dateType === 'use_by';
  const useByMs = sl.useBy ? Date.parse(sl.useBy) : undefined;
  const dests = ctx.destinations.map((d) => ({ ...d, ...ctx.overrides?.[d.id] }));

  const work: Working[] = dests.map((dest) => {
    const tDays = travelDays(dest.travelHours, product, cfg);
    const onArrP10 = sl.p10 - tDays;
    const onArrP50 = sl.p50 - tDays;
    const capLeft = Math.max(0, dest.capacityKg - dest.currentStockKg);
    const reasons: ReasonCode[] = [];

    if (!sl.safe) reasons.push({ code: 'batch_unsafe' });
    if (isUseBy && !dest.acceptsUseBy) reasons.push({ code: 'use_by_not_accepted' });
    if (isUseBy && dest.type === 'rescue' && dest.acceptsUseBy) {
      const brokenChain = sl.reasons.some((r) => r.code === 'temp_excursion' || r.code === 'severe_excursion');
      if (brokenChain) reasons.push({ code: 'rescue_cold_chain_broken' });
      const daysToUseByOnArrival = useByMs !== undefined ? (useByMs - nowMs) / 864e5 - dest.travelHours / 24 : Infinity;
      if (daysToUseByOnArrival < cfg.rescueUseByMinDays)
        reasons.push({ code: 'rescue_use_by_too_close', params: { needed: cfg.rescueUseByMinDays, onArrival: round1(Math.max(0, daysToUseByOnArrival)) } });
    }
    if (useByMs !== undefined && nowMs + dest.travelHours * HOUR_MS >= useByMs)
      reasons.push({ code: 'use_by_before_arrival', params: { useBy: sl.useBy ?? '' } });
    if (onArrP10 < dest.minDaysOnArrival)
      reasons.push({ code: 'below_min_days', params: { needed: dest.minDaysOnArrival, onArrival: round1(onArrP10) } });
    if (capLeft < cfg.minAllocationKg) reasons.push({ code: 'no_capacity', params: { capacityLeftKg: round1(capLeft) } });
    const feasible = reasons.length === 0;

    const decision = decisionFor(dest.type);
    const option: RouteOption = {
      destinationId: dest.id,
      decision,
      score: 0,
      daysLeftOnArrival: round1(Math.max(0, onArrP50)),
      daysLeftOnArrivalP10: round1(Math.max(0, onArrP10)),
      allocatedKg: 0,
      feasible,
      reasons,
      status: feasible ? 'possible' : 'rejected',
    };
    if (decision === 'discount') {
      option.priceFactor = markdownPriceFactor(onArrP50);
      option.markdownPct = Math.round((1 - option.priceFactor) * 100);
    }
    let sellableKg = 0;
    if (feasible) {
      const window = clamp(onArrP50, 0, cfg.maxSellWindowDays);
      const forecast = forecastDemand(dest, product.id, Math.ceil(cfg.maxSellWindowDays));
      const demand = demandOverDays(forecast, window);
      const competing = dest.currentStockKg * cfg.stockCompeteFraction;
      const offered = Math.min(qty, capLeft);
      const sellThrough = offered + competing > 0 ? clamp(demand / (offered + competing), 0, 1) : 0;
      sellableKg = Math.max(0, demand - competing);
      const capacityFit = qty > 0 ? Math.min(1, capLeft / qty) : 1;
      const travel = 1 - Math.min(1, dest.travelHours / cfg.maxTravelHours);
      const tier = cfg.tier[dest.type] ?? 0;
      const w = cfg.weights;
      option.score = round2(w.sellThrough * sellThrough + w.tier * tier + w.capacity * capacityFit + w.travel * travel);
      option.expectedSellThrough = round2(sellThrough);
      if (dest.type !== 'rescue') {
        const pct = Math.round(sellThrough * 100);
        if (sellThrough >= cfg.highDemandSellThrough) reasons.push({ code: 'high_demand', params: { sellThroughPct: pct } });
        else if (sellThrough < cfg.lowDemandSellThrough) reasons.push({ code: 'low_demand', params: { sellThroughPct: pct } });
      }
      if (option.markdownPct !== undefined) reasons.push({ code: 'markdown', params: { pct: option.markdownPct } });
    }
    return { option, dest, capLeft, sellableKg };
  });

  // ---- allocation: market outlets by score, then rescue for the leftover ----
  const byScore = (a: Working, b: Working) => b.option.score - a.option.score || a.dest.travelHours - b.dest.travelHours;
  const feasibleMarket = work.filter((w) => w.option.feasible && w.dest.type !== 'rescue').sort(byScore);
  const feasibleRescue = work.filter((w) => w.option.feasible && w.dest.type === 'rescue').sort(byScore);
  let remaining = sl.safe ? qty : 0;
  for (const w of feasibleMarket) {
    const give = Math.min(remaining, w.capLeft, w.sellableKg);
    if (give >= cfg.minAllocationKg) {
      w.option.allocatedKg = round1(give);
      remaining -= give;
    } else if (remaining > 0) {
      w.option.reasons.push(w.sellableKg < cfg.minAllocationKg ? { code: 'demand_saturated' } : { code: 'lower_score' });
    } else w.option.reasons.push({ code: 'lower_score' });
  }
  const marketAllocated = feasibleMarket.some((w) => w.option.allocatedKg > 0);
  for (const w of feasibleRescue) {
    const give = Math.min(remaining, w.capLeft);
    if (give >= cfg.minAllocationKg) {
      w.option.allocatedKg = round1(give);
      w.option.reasons.push(marketAllocated ? { code: 'rescue_leftover', params: { kg: round1(give) } } : { code: 'no_retail_fit' });
      remaining -= give;
    } else w.option.reasons.push({ code: 'fallback' });
  }
  // A leftover too small for its own load goes to an outlet already receiving this batch (with room), so nothing is left behind.
  if (remaining > 0.5) {
    const top = [...feasibleMarket, ...feasibleRescue]
      .filter((w) => w.option.allocatedKg > 0 && w.capLeft - w.option.allocatedKg >= remaining)
      .sort(byScore)[0];
    if (top) {
      top.option.allocatedKg = round1(top.option.allocatedKg + remaining);
      remaining = 0;
    }
  }
  // Still kg left after expected sales are covered: use the spare room of outlets that accept the batch (discount
  // shops first, as a lower price sells faster), so no food is left without a place. Flagged: may not all sell in time.
  if (remaining > 0.5) {
    const spare = [...feasibleMarket].sort((x, y) => Number(y.dest.type === 'discount') - Number(x.dest.type === 'discount') || byScore(x, y));
    for (const w of [...spare, ...feasibleRescue]) {
      const give = Math.min(remaining, w.capLeft - w.option.allocatedKg);
      if (give < 0.5) continue;
      w.option.allocatedKg = round1(w.option.allocatedKg + give);
      w.option.reasons.push({ code: 'above_forecast', params: { kg: round1(give) } });
      remaining -= give;
      if (remaining <= 0.5) break;
    }
  }
  for (const w of work) if (w.option.allocatedKg > 0) w.option.status = 'recommended';

  const allocations = work.filter((w) => w.option.allocatedKg > 0).map((w) => w.option)
    .sort((a, b) => (a.decision === 'rescue' ? 1 : 0) - (b.decision === 'rescue' ? 1 : 0) || b.score - a.score);
  const statusRank = { recommended: 0, possible: 1, rejected: 2 } as const;
  const all = work.map((w) => w.option)
    .sort((a, b) => statusRank[a.status ?? 'rejected'] - statusRank[b.status ?? 'rejected'] || b.score - a.score);

  const reasons: ReasonCode[] = [];
  let recommended: RouteOption;
  if (!sl.safe) {
    const why = sl.reasons.filter((r) => ['severe_excursion', 'use_by_passed', 'expired'].includes(r.code));
    reasons.push({ code: 'batch_unsafe' }, ...why);
    recommended = blockedOption([{ code: 'batch_unsafe' }, ...why]);
  } else if (allocations[0]) {
    recommended = allocations[0];
    if (allocations.length > 1) reasons.push({ code: 'split', params: { count: allocations.length } });
    if (!marketAllocated) reasons.push({ code: 'rescue_fallback' });
  } else {
    reasons.push({ code: 'no_feasible_destination' });
    recommended = blockedOption([{ code: 'no_feasible_destination' }]);
  }
  const unallocatedKg = sl.safe ? round1(Math.max(0, remaining)) : qty;
  if (sl.safe && unallocatedKg > 0 && allocations.length > 0) reasons.push({ code: 'unallocated', params: { kg: unallocatedKg } });

  return {
    batchId: batch.id,
    recommended,
    alternatives: all.filter((o) => o !== recommended),
    reasons,
    generatedAt,
    allocations,
    unallocatedKg,
  };
}

function blockedOption(reasons: ReasonCode[]): RouteOption {
  return {
    destinationId: null, decision: 'blocked', score: 0, daysLeftOnArrival: 0, allocatedKg: 0,
    feasible: false, reasons, status: 'recommended',
  };
}
