// Demo mode: "Simulate heat spike" on a live in-transit batch. ALL DATA IS SIMULATED.
// Scenario: the refrigerated truck/container waits at the border or port with its cooling off while the outside
// air is 30-35 °C. The air inside climbs to the product's peak (chicken ~31 °C after 3 h at the border, tomatoes
// ~32 °C after 4 h at the port), then the cooling restarts and pulls it down. Readings every 15 min.
// Chicken stays under the 4 h above 8 °C safety limit; its hot hours are scored by the meat ML model.
import type { Batch, BatchEvent, Reading } from '../types';
import meta from './meta.json';

export interface HeatSpike {
  readings: Reading[];
  events: BatchEvent[];
  /** Outside air range during the delay (for the UI copy). */
  outsideC: [number, number];
  hours: number;
  /** Place code of the delay (translated in the UI). */
  place: string;
}

const STEP_MIN = 15;
/** Air temperature reached inside the load, and 15-min steps unplugged, per product. */
const PEAK_INSIDE_C: Record<string, number> = { chicken: 31, tomato: 32 };
const DELAY_STEPS_BY_PRODUCT: Record<string, number> = { chicken: 12, tomato: 16 }; // 3 h / 4 h

/** Batches that can run the demo: in transit with a live sensor link. */
export const canSimulateHeatSpike = (b: Batch) => b.stage === 'in_transit' && b.connectivity === 'live';

export function makeHeatSpike(batch: Batch): HeatSpike {
  const lastT = Date.parse(batch.readings.at(-1)?.t ?? meta.anchor);
  const start = batch.readings.at(-1)?.tempC ?? 2;
  const lastRh = batch.readings.at(-1)?.rh ?? 90;
  const peak = PEAK_INSIDE_C[batch.productId] ?? 18;
  const DELAY_STEPS = DELAY_STEPS_BY_PRODUCT[batch.productId] ?? 16;
  const inside: number[] = [];
  for (let i = 0; i < DELAY_STEPS; i++) inside.push(start + (peak - start) * Math.min(1, (i + 1) / 6));
  inside.push(peak * 0.6, peak * 0.3, start + 1, start + 0.5); // cooling back on: 1 h pull-down
  const place = batch.origin === 'SA' ? 'abu_samra_border' : 'hamad_port';
  const readings = inside.map((tempC, i) => ({
    t: new Date(lastT + (i + 1) * STEP_MIN * 60_000).toISOString(),
    tempC: Math.round(tempC * 10) / 10,
    rh: Math.round(Math.max(85, lastRh - 2 + (i % 3))),
  }));
  const events: BatchEvent[] = [{ t: new Date(lastT + STEP_MIN * 60_000).toISOString(), type: 'port_delay', place }];
  return { readings, events, outsideC: [30, 35], hours: (DELAY_STEPS * STEP_MIN) / 60, place };
}

/** The batch with the simulated spike appended (or unchanged). */
export function withHeatSpike(batch: Batch, spike: HeatSpike | undefined): Batch {
  if (!spike) return batch;
  return { ...batch, readings: [...batch.readings, ...spike.readings], events: [...batch.events, ...spike.events] };
}

/** "Now" for a batch: its last reading, or the simulated anchor. */
export const nowFor = (batch: Batch) => {
  const last = batch.readings.at(-1)?.t;
  return last && last > meta.anchor ? last : meta.anchor;
};
