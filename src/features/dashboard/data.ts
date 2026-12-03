// Dashboard data layer: runs the engine over the simulated data. Owner: chat 3.
// Built against engine TYPES only (the engine may still return mock values).
import { useMemo } from 'react';
import { batches, destinations as baseDestinations, getProduct } from '../../data';
import { nowFor, withHeatSpike, type HeatSpike } from '../../data/demo';
import meta from '../../data/meta.json';
import { computeImpact, fefoSort, predictShelfLife, routeBatch } from '../../engine';
import { useStore, type Approval } from '../../state/store';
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
}

interface BaseRow { batch: Batch; product: ProductProfile; shelfLife: ShelfLifeResult }

// Shelf life does not depend on shop settings, so it is computed once per session.
let baseRows: BaseRow[] | null = null;
function getBaseRows(spikes: Record<string, HeatSpike>): BaseRow[] {
  const rows = getCachedRows();
  if (Object.keys(spikes).length === 0) return rows;
  // Demo mode: re-run the prediction for batches with a simulated heat spike.
  return rows.map((r) => {
    const spike = spikes[r.batch.id];
    if (!spike) return r;
    const batch = withHeatSpike(r.batch, spike);
    return { ...r, batch, shelfLife: predictShelfLife(batch.readings, r.product, { at: nowFor(batch) }) };
  });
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

/** All batches, routed live against the current destinations, FEFO-ordered. */
export function useBatchRows(): { rows: BatchRow[]; destinations: Destination[] } {
  const destinations = useDestinations();
  const spikes = useStore((s) => s.heatSpikes);
  const rows = useMemo(() => {
    const routed = getBaseRows(spikes).map((r) => {
      const routing = routeBatch(r.batch, { product: r.product, shelfLife: r.shelfLife, destinations, now: nowFor(r.batch) });
      return { ...r, routing, options: uniqueOptions(routing) };
    });
    return fefoSort(routed);
  }, [destinations, spikes]);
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

/** Impact per approved batch (and optionally pending recommendations, as a preview). */
export function useImpactItems(includePending = false): { items: ImpactItem[]; total: ImpactSummary; rows: BatchRow[] } {
  const { rows } = useBatchRows();
  const approvals = useStore((s) => s.approvals);
  return useMemo(() => {
    const items: ImpactItem[] = [];
    for (const row of rows) {
      const a = approvals[row.batch.id];
      const rec = row.routing.recommended;
      const option = a ? optionForApproval(row, a) : includePending ? rec : null;
      if (!option) continue;
      // Approving the recommendation approves the engine's whole split plan (e.g. shop + discount + rescue leftover),
      // so every allocated part counts. Choosing another destination sends the whole batch there.
      const followsPlan = option.destinationId === rec.destinationId && option.decision === rec.decision;
      const split = (row.routing.allocations ?? []).filter((o) => o.feasible && o.allocatedKg > 0);
      const parts = followsPlan && split.length > 0 ? split : [option];
      for (const part of parts) {
        const summary = computeImpact([{ batch: row.batch, option: part, product: row.product, routing: row.routing }]);
        items.push({ row, option: part, route: routeOf(part.decision), t: a?.approvedAt ?? NOW, pending: !a, summary });
      }
    }
    items.sort((x, y) => x.t.localeCompare(y.t));
    const total = computeImpact(items.map((i) => ({ batch: i.row.batch, option: i.option, product: i.row.product, routing: i.row.routing })));
    return { items, total, rows };
  }, [rows, approvals, includePending]);
}
