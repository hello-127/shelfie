// Live warning hook (implemented, not yet wired into the UI; optional chat 6 wires it up).
// Re-runs the prediction with the new readings; alerts if p10 days on arrival at the planned destination drops below
// that destination's minimum, and suggests the new best route.
import type { Alert, Batch, Destination, ProductProfile, Reading } from '../types';
import { SHELF_LIFE } from './constants';
import { round1 } from './random';
import { routeBatch, travelDays } from './routing';
import { predictShelfLife } from './shelfLife';

export interface AlertOptions {
  /** Readings received since the last evaluation (appended to batch.readings). */
  newReadings?: Reading[];
  /** Destination to check against. Default: batch.plannedDestinationId looked up in `destinations`. */
  plannedDestination?: Destination;
  /** Candidate destinations for the suggested reroute. */
  destinations?: Destination[];
  now?: string;
}

export function evaluateAlerts(batch: Batch, product: ProductProfile, opts: AlertOptions = {}): Alert[] {
  const readings = [...batch.readings, ...(opts.newReadings ?? [])];
  const last = readings[readings.length - 1];
  const t = opts.now ?? last?.t ?? batch.packedAt;
  const sl = predictShelfLife(readings, product, { packedAt: batch.packedAt, at: opts.now });
  const alerts: Alert[] = [];

  if (!sl.safe) {
    alerts.push({ batchId: batch.id, severity: 'critical', code: 'batch_unsafe', params: { reason: sl.reasons[0]?.code ?? 'unknown' }, t });
    return alerts;
  }

  const fresh = opts.newReadings ?? [];
  const hot = fresh.filter((r) => r.tempC > product.idealTempC + SHELF_LIFE.excursionAboveIdealC);
  if (hot.length > 0)
    alerts.push({ batchId: batch.id, severity: 'info', code: 'temp_excursion', params: { maxTempC: round1(Math.max(...hot.map((r) => r.tempC))), readings: hot.length }, t });

  const planned = opts.plannedDestination ?? opts.destinations?.find((d) => d.id === batch.plannedDestinationId);
  if (planned) {
    const onArrival = sl.p10 - travelDays(planned.travelHours, product);
    if (onArrival < planned.minDaysOnArrival) {
      alerts.push({
        batchId: batch.id, severity: 'warning', code: 'below_planned_min',
        params: { destinationId: planned.id, needed: planned.minDaysOnArrival, onArrival: round1(onArrival) }, t,
      });
      if (opts.destinations?.length) {
        const r = routeBatch(batch, { product, shelfLife: sl, destinations: opts.destinations, now: t });
        if (r.recommended.destinationId && r.recommended.destinationId !== planned.id)
          alerts.push({ batchId: batch.id, severity: 'info', code: 'reroute_suggested', params: { destinationId: r.recommended.destinationId, decision: r.recommended.decision }, t });
      }
    }
  }
  return alerts;
}
