// Impact tracker. Metric definitions (all in kg of product, from human-APPROVED routing options only):
// - kgRerouted:   kg approved to a destination other than the batch's plannedDestinationId, where the planned
//                 destination would have rejected the batch (status 'rejected' in the routing result; if no routing
//                 result is supplied, any move away from a planned destination counts).
// - kgDiscounted: kg approved to a discount outlet (sold at a markdown instead of expiring on a shelf).
// - kgRescued:    kg approved to a food rescue partner (donated instead of discarded).
// - kgSaved:      kg that avoided likely waste = union of the three above (each kg counted once).
// - waterSavedL:  kgSaved x product water footprint (L/kg, Mekonnen & Hoekstra): the embedded water that would have
//                 been wasted with the food. Not a measured saving at the farm.
// - batchesRouted: distinct batches with at least one approved non-blocked option.
// Blocked (unsafe) options never count as saved.
import type { Batch, ImpactSummary, ProductImpact, ProductProfile, RouteOption, RoutingResult } from '../types';
import { round1 } from './random';

export interface ApprovedItem {
  batch: Batch;
  option: RouteOption;
  product: ProductProfile;
  /** Added by chat 2: the routing result the option came from (lets us check the planned destination was rejected). */
  routing?: RoutingResult;
}

const emptyProduct = (): ProductImpact => ({ kgSaved: 0, kgRescued: 0, kgDiscounted: 0, kgRerouted: 0, waterSavedL: 0 });

function plannedWouldReject(item: ApprovedItem): boolean {
  const planned = item.batch.plannedDestinationId;
  if (!planned || item.option.destinationId === planned) return false;
  if (!item.routing) return true;
  const all = [item.routing.recommended, ...item.routing.alternatives];
  const opt = all.find((o) => o.destinationId === planned);
  return opt ? opt.status === 'rejected' || !opt.feasible : true;
}

export function computeImpact(approved: ApprovedItem[]): ImpactSummary {
  const perProduct: Record<string, ProductImpact> = {};
  const routed = new Set<string>();
  for (const item of approved) {
    const { option, product } = item;
    if (option.decision === 'blocked' || option.destinationId === null) continue;
    const kg = Math.max(0, option.allocatedKg > 0 ? option.allocatedKg : item.batch.quantityKg);
    routed.add(item.batch.id);
    const p = (perProduct[product.id] ??= emptyProduct());
    const rerouted = plannedWouldReject(item);
    const discount = option.decision === 'discount';
    const rescue = option.decision === 'rescue';
    if (rerouted) p.kgRerouted += kg;
    if (discount) p.kgDiscounted += kg;
    if (rescue) p.kgRescued += kg;
    if (rerouted || discount || rescue) {
      p.kgSaved += kg;
      p.waterSavedL += kg * product.waterFootprintLPerKg;
    }
  }
  const sum = (k: keyof ProductImpact) => round1(Object.values(perProduct).reduce((a, p) => a + p[k], 0));
  for (const p of Object.values(perProduct)) (Object.keys(p) as (keyof ProductImpact)[]).forEach((k) => (p[k] = round1(p[k])));
  return {
    kgSaved: sum('kgSaved'),
    kgRescued: sum('kgRescued'),
    kgDiscounted: sum('kgDiscounted'),
    kgRerouted: sum('kgRerouted'),
    waterSavedL: Math.round(sum('waterSavedL')),
    batchesRouted: routed.size,
    perProduct,
  };
}
