/**
 * Deterministic simulated-data generator for Shelfie.  Run: npm run gen:data
 * ALL OUTPUT IS SIMULATED. No real stores, charities or registered GTINs.
 *
 * Strawberry traces are shaped on the cold-chain profile reported in
 * Abdella, Brecht & Uysal (2021), arXiv:2103.12895: field heat -> forced-air pre-cooling to ~1-2 C,
 * then 1-4 C transit with small fluctuations. On top we add Qatar-specific stress events
 * (port/unloading delay spikes to 20-35 C for 1-6 h, door-open events, reefer failure).
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { makeGtin14 } from '../src/data/gs1.ts';
import type { Batch, BatchEvent, BatchStage, Destination, ProductProfile, Reading, SalesPoint } from '../src/types.ts';

const SEED = 20261205;
/** Simulated "now" for the whole dataset. The UI treats this as the current time. */
const ANCHOR = Date.parse('2026-12-04T06:00:00Z');
const STEP_MIN = 15;
const HOUR = 3_600_000;

// ---------- seeded RNG ----------
function mulberry32(a: number) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = mulberry32(SEED);
const uni = (a: number, b: number) => a + (b - a) * rand();
const gauss = (mu = 0, sd = 1) => {
  const u = Math.max(rand(), 1e-12), v = rand();
  return mu + sd * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
};
const r1 = (x: number) => Math.round(x * 10) / 10;
const iso = (ms: number) => new Date(ms).toISOString().replace('.000Z', 'Z');

// ---------- products ----------
const P = 'PLACEHOLDER - calibrate in chat 2';
const products: ProductProfile[] = [
  {
    id: 'strawberry', name: { en: 'Strawberries', ar: 'فراولة' }, gtin: makeGtin14('0020000000001'),
    idealTempC: 0, baseShelfLifeDaysAt0C: { min: 7, mode: 10, max: 14 }, q10: { min: 2.5, mode: 3.5, max: 4.5 },
    humidityOptimal: [90, 95], dateType: 'best_before', waterFootprintLPerKg: 347, status: 'full',
    sources: [`Numeric model parameters: ${P}`, 'Abdella, Brecht & Uysal 2021, arXiv:2103.12895 (cold-chain trace shape)', 'Water footprint: Mekonnen & Hoekstra 2011 (global avg, to verify)'],
  },
  {
    id: 'lettuce', name: { en: 'Leafy greens (lettuce)', ar: 'خضار ورقية (خس)' }, gtin: makeGtin14('0020000000002'),
    idealTempC: 0, baseShelfLifeDaysAt0C: { min: 10, mode: 14, max: 21 }, q10: { min: 2, mode: 3, max: 4 },
    humidityOptimal: [95, 100], dateType: 'best_before', waterFootprintLPerKg: 237, status: 'preview',
    sources: [`Numeric model parameters: ${P}`],
  },
  {
    id: 'yogurt', name: { en: 'Chilled yogurt', ar: 'زبادي مبرد' }, gtin: makeGtin14('0020000000003'),
    idealTempC: 4, baseShelfLifeDaysAt0C: { min: 21, mode: 28, max: 35 }, q10: { min: 2, mode: 2.5, max: 3 },
    humidityOptimal: [0, 100], dateType: 'use_by', waterFootprintLPerKg: 1100, status: 'preview',
    sources: [`Numeric model parameters: ${P}`],
  },
];

// ---------- batch trace model ----------
type Scenario = NonNullable<Batch['scenario']>;
interface Stress { kind: 'port_delay' | 'door_open' | 'reefer_failure'; at: 'transit' | 'port' | 'warehouse'; offsetH: number; durH: number; peakC: number }
interface Spec {
  productId: string; scenario: Scenario; stage: BatchStage; origin: string; mode: 'truck' | 'air' | 'sea';
  pallets: number; live?: boolean; stress?: Stress[]; transitBase?: number; planned?: string; importer?: string;
}

const specs: Spec[] = [
  // 12 strawberry
  { productId: 'strawberry', scenario: 'excellent', stage: 'in_transit', origin: 'JO', mode: 'truck', pallets: 4, live: true, transitBase: 1.2 },
  { productId: 'strawberry', scenario: 'average', stage: 'in_transit', origin: 'EG', mode: 'truck', pallets: 5, live: true, transitBase: 2.8, stress: [{ kind: 'door_open', at: 'transit', offsetH: 10, durH: 0.75, peakC: 12 }] },
  { productId: 'strawberry', scenario: 'excellent', stage: 'warehouse', origin: 'ES', mode: 'air', pallets: 2, transitBase: 1.5 },
  { productId: 'strawberry', scenario: 'excellent', stage: 'dispatched', origin: 'NL', mode: 'air', pallets: 2, transitBase: 1.4, planned: 'dest-sup-a' },
  { productId: 'strawberry', scenario: 'good', stage: 'warehouse', origin: 'EG', mode: 'truck', pallets: 6, transitBase: 2.2, stress: [{ kind: 'door_open', at: 'warehouse', offsetH: 3, durH: 0.5, peakC: 10 }] },
  { productId: 'strawberry', scenario: 'good', stage: 'at_port', origin: 'JO', mode: 'truck', pallets: 4, transitBase: 2.5 },
  { productId: 'strawberry', scenario: 'good', stage: 'warehouse', origin: 'US', mode: 'air', pallets: 3, transitBase: 2.0, stress: [{ kind: 'port_delay', at: 'port', offsetH: 0.5, durH: 1, peakC: 21 }] },
  { productId: 'strawberry', scenario: 'average', stage: 'warehouse', origin: 'EG', mode: 'truck', pallets: 5, transitBase: 3.2, stress: [{ kind: 'port_delay', at: 'port', offsetH: 1, durH: 2.5, peakC: 24 }] },
  { productId: 'strawberry', scenario: 'average', stage: 'dispatched', origin: 'LB', mode: 'truck', pallets: 3, transitBase: 3.5, planned: 'dest-sup-b', stress: [{ kind: 'door_open', at: 'transit', offsetH: 20, durH: 1, peakC: 14 }] },
  { productId: 'strawberry', scenario: 'bad', stage: 'warehouse', origin: 'EG', mode: 'sea', pallets: 6, transitBase: 3.8, stress: [{ kind: 'port_delay', at: 'port', offsetH: 0.5, durH: 5, peakC: 32 }] },
  { productId: 'strawberry', scenario: 'bad', stage: 'at_port', origin: 'JO', mode: 'truck', pallets: 4, transitBase: 3.0, stress: [{ kind: 'reefer_failure', at: 'transit', offsetH: 14, durH: 8, peakC: 22 }] },
  { productId: 'strawberry', scenario: 'unsafe', stage: 'warehouse', origin: 'EG', mode: 'truck', pallets: 5, transitBase: 3.9, stress: [
    { kind: 'reefer_failure', at: 'transit', offsetH: 6, durH: 14, peakC: 26 },
    { kind: 'port_delay', at: 'port', offsetH: 0.5, durH: 6, peakC: 35 },
  ] },
  // 2 lettuce
  { productId: 'lettuce', scenario: 'good', stage: 'warehouse', origin: 'NL', mode: 'air', pallets: 3, transitBase: 1.5 },
  { productId: 'lettuce', scenario: 'average', stage: 'at_port', origin: 'JO', mode: 'truck', pallets: 4, transitBase: 3.0, stress: [{ kind: 'port_delay', at: 'port', offsetH: 0.5, durH: 2, peakC: 26 }] },
  // 2 yogurt
  { productId: 'yogurt', scenario: 'good', stage: 'warehouse', origin: 'SA', mode: 'truck', pallets: 6, transitBase: 3.5 },
  { productId: 'yogurt', scenario: 'bad', stage: 'dispatched', origin: 'SA', mode: 'truck', pallets: 4, transitBase: 4.5, planned: 'dest-gro-a', stress: [{ kind: 'reefer_failure', at: 'transit', offsetH: 4, durH: 7, peakC: 18 }] },
];

const KG_PER_PALLET: Record<string, number> = { strawberry: 380, lettuce: 300, yogurt: 600 };
const ENTRY: Record<Spec['mode'], string> = { truck: 'abu_samra_border', air: 'hamad_airport', sea: 'hamad_port' };

function buildBatch(spec: Spec, idx: number): Batch {
  const product = products.find((p) => p.id === spec.productId)!;
  const chilled = spec.productId === 'yogurt';
  // milestones in hours since packing
  const fieldH = chilled ? 0 : uni(1, 3);
  const precoolH = chilled ? 0 : uni(1, 2);
  const departH = fieldH + precoolH + uni(4, 10);
  const transitH = spec.mode === 'air' ? uni(8, 14) : spec.mode === 'sea' ? uni(60, 80) : uni(30, 60);
  const portArrH = departH + transitH;
  const portDelay = (spec.stress ?? []).filter((s) => s.at === 'port').reduce((m, s) => Math.max(m, s.offsetH + s.durH), 0);
  const clearH = portArrH + uni(3, 6) + portDelay;
  const whArrH = clearH + uni(1.5, 3);
  const dispatchH = whArrH + uni(14, 30);
  const endH = (() => {
    switch (spec.stage) {
      case 'in_transit': return departH + transitH * uni(0.55, 0.75);
      case 'at_port': return portArrH + Math.max(portDelay, 1) + uni(0.5, 1.5);
      case 'warehouse': return whArrH + (dispatchH - whArrH) * uni(0.2, 0.85);
      case 'dispatched': return dispatchH + uni(1, 3);
    }
  })();

  const packedMs = ANCHOR - Math.round(endH * 4) * (HOUR / 4);
  const phaseStart = { transit: departH, port: portArrH, warehouse: whArrH };
  const base = spec.transitBase ?? 2;

  const target = (h: number): number => {
    let t: number;
    if (h < fieldH) t = uni(20, 24);
    else if (h < departH) t = chilled ? 4 : 1.2;
    else if (h < portArrH) t = base + 0.4 * Math.sin(h / 3);
    else if (h < whArrH) t = base + 0.8;
    else if (h < dispatchH) t = chilled ? 3.5 : 1.5;
    else t = base + 1;
    for (const s of spec.stress ?? []) {
      const s0 = phaseStart[s.at] + s.offsetH;
      if (h >= s0 && h < s0 + s.durH) {
        // reefer failure ramps slowly toward ambient; other events are near-instant
        t = s.kind === 'reefer_failure' ? Math.max(t, base + (s.peakC - base) * Math.min(1, (h - s0) / (s.durH * 0.6))) : s.peakC;
      }
    }
    return t;
  };

  const readings: Reading[] = [];
  let temp = chilled ? 4 : 22;
  const steps = Math.round(endH * (60 / STEP_MIN));
  for (let i = 0; i <= steps; i++) {
    const h = (i * STEP_MIN) / 60;
    const tgt = target(h);
    const tau = h >= fieldH && h < fieldH + precoolH ? 0.35 : 0.5; // hours
    temp += (tgt - temp) * (1 - Math.exp(-(STEP_MIN / 60) / tau));
    const tempC = r1(temp + gauss(0, 0.15));
    const warm = Math.max(0, tempC - 5);
    const rh = Math.round(Math.min(98, Math.max(55, uni(91, 95) - warm * 0.9 + gauss(0, 0.6))));
    readings.push({ t: iso(packedMs + i * STEP_MIN * 60_000), tempC, rh: chilled ? Math.round(uni(60, 75)) : rh });
  }

  const at = (h: number) => iso(packedMs + Math.round(h * 4) * (HOUR / 4));
  const events: BatchEvent[] = [{ t: at(0), type: 'packed', place: 'origin' }];
  if (!chilled) events.push({ t: at(fieldH + precoolH), type: 'precooled', place: 'origin' });
  events.push({ t: at(departH), type: 'departed', place: 'origin' });
  if (endH >= portArrH) events.push({ t: at(portArrH), type: 'arrived_port', place: ENTRY[spec.mode] });
  for (const s of spec.stress ?? []) {
    const s0 = phaseStart[s.at] + s.offsetH;
    if (s0 <= endH) events.push({ t: at(s0), type: s.kind, place: s.at === 'transit' ? 'in_transit' : s.at === 'port' ? ENTRY[spec.mode] : 'warehouse_a' });
  }
  if (endH >= clearH) events.push({ t: at(clearH), type: 'customs_cleared', place: ENTRY[spec.mode] });
  if (endH >= whArrH) events.push({ t: at(whArrH), type: 'arrived_warehouse', place: 'warehouse_a' });
  if (endH >= dispatchH) events.push({ t: at(dispatchH), type: 'dispatched', place: 'warehouse_a' });
  events.sort((a, b) => a.t.localeCompare(b.t));

  const code = spec.productId.slice(0, 3).toUpperCase();
  const n = String(idx + 1).padStart(3, '0');
  return {
    id: `SHF-${code}-${n}`,
    gtin: product.gtin,
    lot: `L2612-${code}${n}`,
    productId: spec.productId,
    origin: spec.origin,
    packedAt: iso(packedMs),
    quantityKg: spec.pallets * KG_PER_PALLET[spec.productId]!,
    pallets: spec.pallets,
    importerId: spec.importer ?? (idx % 2 === 0 ? 'importer-a' : 'importer-b'),
    ...(spec.planned ? { plannedDestinationId: spec.planned } : {}),
    connectivity: spec.live ? 'live' : 'store_and_forward',
    stage: spec.stage,
    readings,
    events,
    scenario: spec.scenario,
  };
}

// ---------- destinations ----------
const dayMult = (dow: number) => ({ 4: 1.15, 5: 1.4, 6: 1.3 } as Record<number, number>)[dow] ?? 1; // Thu, Fri, Sat
function sales(baseKg: number): SalesPoint[] {
  const out: SalesPoint[] = [];
  const firstDay = ANCHOR - 56 * 24 * HOUR;
  for (let d = 0; d < 56; d++) {
    const ms = firstDay + d * 24 * HOUR;
    const trend = 1 + 0.002 * d;
    const kg = Math.max(0, baseKg * trend * dayMult(new Date(ms).getUTCDay()) * (1 + gauss(0, 0.12)));
    out.push({ date: new Date(ms).toISOString().slice(0, 10), kg: r1(kg) });
  }
  return out;
}
function dest(id: string, en: string, ar: string, type: Destination['type'], minDays: number, cap: number, stockPct: number,
  travel: number, base: [number, number, number], acceptsUseBy: boolean, priceFactor?: number): Destination {
  return {
    id, name: { en, ar }, type, minDaysOnArrival: minDays, capacityKg: cap, currentStockKg: Math.round(cap * stockPct),
    travelHours: travel, acceptsUseBy,
    salesHistory: { strawberry: sales(base[0]), lettuce: sales(base[1]), yogurt: sales(base[2]) },
    ...(priceFactor !== undefined ? { priceFactor } : {}),
  };
}
const destinations: Destination[] = [
  dest('dest-sup-a', 'Retailer A', 'متجر التجزئة أ', 'supermarket', 5, 2400, 0.55, 1.5, [180, 120, 260], true, 1),
  dest('dest-sup-b', 'Retailer B', 'متجر التجزئة ب', 'supermarket', 1.5, 1800, 0.4, 3, [130, 90, 200], true, 1),
  dest('dest-sup-c', 'Retailer C', 'متجر التجزئة ج', 'supermarket', 1.5, 1400, 0.7, 5, [95, 70, 150], true, 1),
  dest('dest-dis-a', 'Discount Market A', 'سوق التخفيضات أ', 'discount', 1, 1200, 0.35, 2, [70, 45, 110], true, 0.6),
  dest('dest-dis-b', 'Discount Market B', 'سوق التخفيضات ب', 'discount', 1, 900, 0.5, 8, [55, 35, 80], true, 0.5),
  dest('dest-res-a', 'Restaurant A', 'مطعم أ', 'restaurant', 1, 300, 0.3, 1, [25, 18, 15], true),
  dest('dest-gro-a', 'Grocery A', 'بقالة أ', 'grocery', 1.5, 400, 0.45, 4, [30, 22, 40], true, 0.9),
  dest('dest-rescue-a', 'Food Rescue Partner A', 'شريك إنقاذ الغذاء أ', 'rescue', 0.5, 800, 0.2, 2.5, [40, 30, 0], false, 0),
];

// ---------- write ----------
const batches = specs.map(buildBatch);
const outDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'data');
mkdirSync(outDir, { recursive: true });
const write = (name: string, data: unknown) => writeFileSync(join(outDir, name), JSON.stringify(data) + '\n');
write('products.json', products);
write('batches.json', batches);
write('destinations.json', destinations);
write('meta.json', { simulated: true, seed: SEED, anchor: iso(ANCHOR), readingIntervalMin: STEP_MIN, generator: 'scripts/generate-data.ts' });
console.log(`Wrote ${products.length} products, ${batches.length} batches (${batches.reduce((n, b) => n + b.readings.length, 0)} readings), ${destinations.length} destinations.`);
