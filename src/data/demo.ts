// Demo mode: "Simulate heat spike" on a live in-transit batch. ALL DATA IS SIMULATED.
// Scenario: the reefer container sits unplugged on the quay at Hamad Port for 4 h while the outside air is
// 30-35 °C. Container walls and the cold load slow the rise, so the air inside climbs from ~2 °C to ~18 °C,
// then the reefer is plugged back in and pulls the air down again. Readings every 15 min, like the sensors.
import type { Batch, BatchEvent, Reading } from '../types';
import meta from './meta.json';

export interface HeatSpike {
  readings: Reading[];
  events: BatchEvent[];
  /** Outside air range during the delay (for the UI copy). */
  outsideC: [number, number];
  hours: number;
}

const STEP_MIN = 15;
const PEAK_INSIDE_C = 18;
const DELAY_STEPS = 16; // 16 x 15 min = 4 h unplugged

/** Batches that can run the demo: in transit with a live sensor link. */
export const canSimulateHeatSpike = (b: Batch) => b.stage === 'in_transit' && b.connectivity === 'live';

export function makeHeatSpike(batch: Batch): HeatSpike {
  const lastT = Date.parse(batch.readings.at(-1)?.t ?? meta.anchor);
  const start = batch.readings.at(-1)?.tempC ?? 2;
  const lastRh = batch.readings.at(-1)?.rh ?? 90;
  const inside: number[] = [];
  for (let i = 0; i < DELAY_STEPS; i++) inside.push(start + (PEAK_INSIDE_C - start) * Math.min(1, (i + 1) / 6));
  inside.push(PEAK_INSIDE_C * 0.6, PEAK_INSIDE_C * 0.3, 3, 2); // reefer plugged back in: 1 h pull-down
  const readings = inside.map((tempC, i) => ({
    t: new Date(lastT + (i + 1) * STEP_MIN * 60_000).toISOString(),
    tempC: Math.round(tempC * 10) / 10,
    rh: Math.round(Math.max(85, lastRh - 2 + (i % 3))),
  }));
  const events: BatchEvent[] = [
    { t: new Date(lastT + STEP_MIN * 60_000).toISOString(), type: 'port_delay', place: 'hamad_port' },
  ];
  return { readings, events, outsideC: [30, 35], hours: (DELAY_STEPS * STEP_MIN) / 60 };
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
