// Dashboard data layer: runs the engine over the simulated data.
// Built against engine TYPES only (the engine may still return mock values).
import { useMemo } from 'react';
import { batches, destinations as baseDestinations, getProduct } from '../../data';
import { nowFor, withHeatSpike, type HeatSpike } from '../../data/demo';
import meta from '../../data/meta.json';
import { computeImpact, fefoSort, predictShelfLife, routeBatch } from '../../engine';
import { useStore, type Approval, type ApprovalPart } from '../../state/store';
import type {
  Batch, Destination, DestinationType, ImpactSummary, ProductProfile, RouteDecision, RouteOption, RoutingResult, ShelfLifeResult,
} from '../../types';

/** Simulated "now" (never Date.now() for days-left maths). */
export const NOW = meta.anchor;

export interface BatchRow {
  batch: Batch;
  product: ProductProfile;
  shelfLife: ShelfLifeResult;
  routing: RoutingResult;
  /** recommended + alternatives, de-duplicated */
  options: RouteOption[];
  /** Destinations as this batch sees them: stock includes kg already promised to shops by OTHER batches. */
  destinations: Destination[];
}

interface BaseRow { batch: Batch; product: ProductProfile; shelfLife: ShelfLifeResult }

// Shelf life does not depend on shop settings, so it is computed once per session.
let baseRows: BaseRow[] | null = null;
function getBaseRows(spikes: Record<string, HeatSpike>, shipped: Batch[]): BaseRow[] {
  const rows = shipped.length ? [...getCachedRows(), ...shipped.flatMap(shippedRow)] : getCachedRows();
  if (Object.keys(spikes).length === 0) return rows;
  // Demo mode: re-run the prediction for batches with a simulated heat spike.
  return rows.map((r) => {
    const spike = spikes[r.batch.id];
    if (!spike) return r;
    const batch = withHeatSpike(r.batch, spike);
    return { ...r, batch, shelfLife: predictShelfLife(batch.readings, r.product, { at: nowFor(batch) }) };
  });
}
// Batches shipped by suppliers during the demo: predicted once each.
const shippedRows = new Map<string, BaseRow>();
function shippedRow(batch: Batch): BaseRow[] {
  const hit = shippedRows.get(batch.id);
  if (hit && hit.batch === batch) return [hit];
  const product = getProduct(batch.productId);
  if (!product) return [];
  const row = { batch, product, shelfLife: predictShelfLife(batch.readings, product, { at: nowFor(batch) }) };
  shippedRows.set(batch.id, row);
  return [row];
}
function getCachedRows(): BaseRow[] {
  if (baseRows) return baseRows;
  baseRows = batches.flatMap((batch) => {
    const product = getProduct(batch.productId);
    if (!product) return [];
    return [{ batch, product, shelfLife: predictShelfLife(batch.readings, product, { at: NOW }) }];
  });
  return baseRows;
}

/** Destinations with the user's edits (store.destinationOverrides) applied. */
export function useDestinations(): Destination[] {
  const overrides = useStore((s) => s.destinationOverrides);
  return useMemo(() => baseDestinations.map((d) => ({ ...d, ...overrides[d.id] })), [overrides]);
}

function uniqueOptions(r: RoutingResult): RouteOption[] {
  const seen = new Set<string>();
  return [r.recommended, ...r.alternatives].filter((o) => {
    const k = `${o.destinationId ?? 'none'}|${o.decision}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

/** Request still counts (waiting or accepted). */
export const isActive = (p: ApprovalPart) => p.status === 'pending' || p.status === 'accepted';

/** Shops that declined a request for this batch: the engine re-plans without them. */
export const declinedIds = (a: Approval | undefined) => new Set((a?.parts ?? []).filter((p) => p.status === 'declined').map((p) => p.destinationId));

/** The approved plan as shop parts. Old approvals (no parts) = the whole batch to one place, already accepted. */
export function partsOf(a: Approval | undefined, row: BatchRow): ApprovalPart[] {
  if (!a) return [];
  if (a.parts) return a.parts;
  if (!a.destinationId) return [];
  return [{ destinationId: a.destinationId, decision: a.decision, kg: row.batch.quantityKg, status: 'accepted', sentAt: a.approvedAt, respondedAt: a.approvedAt }];
}

/** kg still without a shop: batch minus pending and accepted requests. */
export function remainingKg(a: Approval | undefined, row: BatchRow): number {
  if (a && !a.parts && a.decision === 'blocked') return 0;
  const used = partsOf(a, row).filter(isActive).reduce((x, p) => x + p.kg, 0);
  return Math.max(0, Math.round(row.batch.quantityKg - used));
}

/** Where a batch is in the decision flow: to decide (no plan, or kg without a shop), waiting for shops, or done. */
export type DecisionStage = 'todo' | 'waiting' | 'done';
export function decisionStage(a: Approval | undefined, row: BatchRow): DecisionStage {
  if (!a) return 'todo';
  if (!a.parts) return 'done'; // blocked batch on hold, or an old whole-batch approval
  if (remainingKg(a, row) > 0) return 'todo';
  return a.parts.some((p) => p.status === 'pending') ? 'waiting' : 'done';
}

/** kg promised to each shop (waiting or accepted requests), over the given approvals. */
export function committedKg(approvals: Record<string, Approval | undefined>): Record<string, number> {
  const out: Record<string, number> = {};
  for (const a of Object.values(approvals)) for (const p of a?.parts ?? []) if (isActive(p)) out[p.destinationId] = (out[p.destinationId] ?? 0) + p.kg;
  return out;
}

/** All batches, routed live against the current destinations, FEFO-ordered. */
export function useBatchRows(): { rows: BatchRow[]; destinations: Destination[] } {
  const destinations = useDestinations();
  const spikes = useStore((s) => s.heatSpikes);
  const approvals = useStore((s) => s.approvals);
  const shipped = useStore((s) => s.shippedBatches);
  const rows = useMemo(() => {
    const committed = committedKg(approvals);
    const routed = getBaseRows(spikes, shipped).map((r) => {
      const declined = declinedIds(approvals[r.batch.id]);
      const own = committedKg({ [r.batch.id]: approvals[r.batch.id] });
      const shared = destinations.map((d) => {
        const used = (committed[d.id] ?? 0) - (own[d.id] ?? 0);
        return used > 0 ? { ...d, currentStockKg: d.currentStockKg + used } : d;
      });
      const dests = declined.size ? shared.filter((d) => !declined.has(d.id)) : shared;
      const routing = routeBatch(r.batch, { product: r.product, shelfLife: r.shelfLife, destinations: dests, now: nowFor(r.batch) });
      return { ...r, routing, options: uniqueOptions(routing), destinations: shared };
    });
    return fefoSort(routed);
  }, [destinations, spikes, approvals, shipped]);
  return { rows, destinations };
}

export function optionFor(row: BatchRow, destId: string | null): RouteOption | undefined {
  return row.options.find((o) => o.destinationId === destId);
}

export function decisionForType(type: DestinationType | undefined): RouteDecision {
  if (type === 'rescue') return 'rescue';
  if (type === 'discount') return 'discount';
  return 'supermarket';
}

/** The RouteOption that matches a human approval (falls back to the recommendation re-targeted). */
export function optionForApproval(row: BatchRow, a: Approval): RouteOption {
  return (
    row.options.find((o) => o.destinationId === a.destinationId && o.decision === a.decision) ??
    row.options.find((o) => o.destinationId === a.destinationId) ?? { ...row.routing.recommended, destinationId: a.destinationId, decision: a.decision }
  );
}

export type ImpactRoute = 'discount' | 'rescue' | 'rerouted';
export const routeOf = (d: RouteDecision): ImpactRoute | null =>
  d === 'discount' ? 'discount' : d === 'rescue' ? 'rescue' : d === 'supermarket' ? 'rerouted' : null;

export interface ImpactItem {
  row: BatchRow;
  option: RouteOption;
  route: ImpactRoute | null;
  /** ISO time the decision applies from */
  t: string;
  pending: boolean;
  summary: ImpactSummary;
}

/** Impact per batch. Only shop-ACCEPTED parts count; waiting requests (and, as a preview, plain recommendations) are pending. */
export function useImpactItems(includePending = false): { items: ImpactItem[]; total: ImpactSummary; rows: BatchRow[] } {
  const { rows } = useBatchRows();
  const approvals = useStore((s) => s.approvals);
  return useMemo(() => {
    const items: ImpactItem[] = [];
    const push = (row: BatchRow, part: RouteOption, t: string, pending: boolean) => {
      const summary = computeImpact([{ batch: row.batch, option: part, product: row.product, routing: row.routing }]);
      items.push({ row, option: part, route: routeOf(part.decision), t, pending, summary });
    };
    for (const row of rows) {
      const a = approvals[row.batch.id];
      const rec = row.routing.recommended;
      if (a) {
        for (const p of partsOf(a, row)) {
          if (!isActive(p) || (p.status === 'pending' && !includePending)) continue;
          const base = optionFor(row, p.destinationId) ?? rec;
          const option: RouteOption = { ...base, destinationId: p.destinationId, decision: p.decision, allocatedKg: p.kg };
          push(row, option, p.respondedAt ?? p.sentAt, p.status === 'pending');
        }
      } else if (includePending) {
        const split = (row.routing.allocations ?? []).filter((o) => o.feasible && o.allocatedKg > 0);
        for (const part of split.length > 0 ? split : [rec]) push(row, part, NOW, true);
      }
    }
    items.sort((x, y) => x.t.localeCompare(y.t));
    const total = computeImpact(items.map((i) => ({ batch: i.row.batch, option: i.option, product: i.row.product, routing: i.row.routing })));
    return { items, total, rows };
  }, [rows, approvals, includePending]);
}
