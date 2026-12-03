/**
 * Deterministic simulated-data generator for Shelfie.  Run: npm run gen:data
 * ALL OUTPUT IS SIMULATED. No real stores, charities or registered GTINs.
 *
 * Products: chilled chicken and tomatoes (full), lettuce and yogurt (preview). Model parameters come from
 * src/engine/constants.ts (single source). Produce traces follow the cold-chain shape in Abdella, Brecht & Uysal
 * (2021), arXiv:2103.12895 (field heat -> pre-cooling -> steady transit); chicken starts after the plant chiller.
 * On top we add Qatar-specific stress events (port/border delays, door-open events, reefer failure, a too-cold
 * mixed load for chill-sensitive tomatoes).
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { makeGtin14 } from '../src/data/gs1.ts';
import { PRODUCT_CALIBRATION } from '../src/engine/constants.ts';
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

// ---------- products (numbers from engine/constants.ts) ----------
function product(id: string, name: { en: string; ar: string }, gtinBody: string, dateType: ProductProfile['dateType'],
  status: ProductProfile['status'], categoryId: string, sources: string[]): ProductProfile {
  const c = PRODUCT_CALIBRATION[id]!;
  return {
    id, name, gtin: makeGtin14(gtinBody), idealTempC: c.idealTempC, baseShelfLifeDaysAt0C: c.baseShelfLifeDays, q10: c.q10,
    humidityOptimal: c.humidityOptimal, dateType, waterFootprintLPerKg: c.waterFootprintLPerKg, status, sources, categoryId,
    ...(c.kinetics ? { kinetics: c.kinetics } : {}),
    ...(c.chilling ? { chilling: c.chilling } : {}),
    ...(c.useByDays ? { useByDays: c.useByDays } : {}),
  };
}
const products: ProductProfile[] = [
  product('chicken', { en: 'Chilled chicken', ar: 'دجاج مبرّد' }, '0020000000004', 'use_by', 'full', 'meat', [
    'Ratkowsky square-root model for spoilage-bacteria growth (Ratkowsky et al. 1982, J. Bacteriol. 149:1-5)',
    'Growth-rate model to be trained on ComBase (USDA ARS) poultry records: scripts/train-chicken.ts',
    'Safety gate: UK Food Standards Agency chill-control guidance (8 C, max 4 h out of control)',
    'Water footprint: Mekonnen & Hoekstra 2012, chicken meat 4325 L/kg',
  ]),
  product('tomato', { en: 'Tomatoes', ar: 'طماطم' }, '0020000000005', 'best_before', 'full', 'climacteric', [
    'Q10 about 2.18 for tomato soluble solids (Rona Teknik Pertanian 2019)',
    'USDA Agriculture Handbook 66 (tomato storage 7-13 C) and WA DPIRD storage table (85-95% RH)',
    'Storage-risk ML model trained on the Mendeley IoT cold-storage dataset (CC BY 4.0): scripts/train-fruit.ts',
    'Water footprint: Mekonnen & Hoekstra 2011, tomato 214 L/kg',
  ]),
  product('lettuce', { en: 'Leafy greens (lettuce)', ar: 'خضار ورقية (خس)' }, '0020000000002', 'best_before', 'preview', 'leafy', [
    'PREVIEW, estimated: USDA Agriculture Handbook 66 (2016), Lettuce: 0 C, 98-100% RH, about 2-3 weeks',
    'Water footprint: Mekonnen & Hoekstra 2011 (lettuce, estimated)',
  ]),
  product('yogurt', { en: 'Chilled yogurt', ar: 'زبادي مبرد' }, '0020000000003', 'use_by', 'preview', 'dairy', [
    'PREVIEW, estimated: chilled dairy at 4 C, typical labelled life 3-5 weeks',
    'Water footprint: Mekonnen & Hoekstra 2012 (milk, estimated)',
  ]),
];

/** How each product's temperature behaves before departure and in storage. */
const PROFILE: Record<string, { fieldC?: [number, number]; packC: number; holdC: number; startC: number; rh: [number, number] }> = {
  chicken: { packC: 0.5, holdC: 1, startC: 4, rh: [76, 88] },
  tomato: { fieldC: [26, 32], packC: 12, holdC: 11, startC: 28, rh: [86, 93] },
  lettuce: { fieldC: [20, 24], packC: 1.2, holdC: 1.5, startC: 22, rh: [91, 97] },
  yogurt: { packC: 4, holdC: 3.5, startC: 4, rh: [60, 75] },
};

// ---------- batch trace model ----------
type Scenario = NonNullable<Batch['scenario']>;
interface Stress { kind: 'port_delay' | 'door_open' | 'reefer_failure'; at: 'transit' | 'port' | 'warehouse'; offsetH: number; durH: number; peakC: number }
interface Spec {
  productId: string; scenario: Scenario; stage: BatchStage; origin: string; mode: 'truck' | 'air' | 'sea';
  pallets: number; live?: boolean; stress?: Stress[]; transitBase?: number; planned?: string; importer?: string;
}

const specs: Spec[] = [
  // 7 chicken (use-by). transitBase = typical air temperature in the truck/plane.
  { productId: 'chicken', scenario: 'excellent', stage: 'in_transit', origin: 'SA', mode: 'truck', pallets: 4, live: true, transitBase: 1 },
  { productId: 'chicken', scenario: 'average', stage: 'in_transit', origin: 'SA', mode: 'truck', pallets: 5, live: true, transitBase: 2.6, stress: [{ kind: 'door_open', at: 'transit', offsetH: 9, durH: 0.5, peakC: 7 }] },
  { productId: 'chicken', scenario: 'good', stage: 'warehouse', origin: 'TR', mode: 'air', pallets: 2, transitBase: 1.8 },
  { productId: 'chicken', scenario: 'excellent', stage: 'dispatched', origin: 'SA', mode: 'truck', pallets: 3, transitBase: 0.8, planned: 'dest-sup-a' },
  { productId: 'chicken', scenario: 'average', stage: 'warehouse', origin: 'OM', mode: 'truck', pallets: 4, transitBase: 2.2, stress: [{ kind: 'port_delay', at: 'port', offsetH: 0.5, durH: 2, peakC: 12 }] },
  { productId: 'chicken', scenario: 'bad', stage: 'at_port', origin: 'FR', mode: 'air', pallets: 2, transitBase: 2.5, stress: [{ kind: 'reefer_failure', at: 'transit', offsetH: 3, durH: 5, peakC: 11 }] },
  { productId: 'chicken', scenario: 'good', stage: 'warehouse', origin: 'TR', mode: 'sea', pallets: 3, transitBase: 1.4 },
  { productId: 'chicken', scenario: 'unsafe', stage: 'warehouse', origin: 'SA', mode: 'truck', pallets: 4, transitBase: 2, stress: [{ kind: 'port_delay', at: 'port', offsetH: 0.5, durH: 5.5, peakC: 27 }] },
  // 7 tomato (best before, chill-sensitive)
  { productId: 'tomato', scenario: 'excellent', stage: 'in_transit', origin: 'JO', mode: 'truck', pallets: 5, live: true, transitBase: 11 },
  { productId: 'tomato', scenario: 'good', stage: 'warehouse', origin: 'TR', mode: 'truck', pallets: 6, transitBase: 12 },
  { productId: 'tomato', scenario: 'average', stage: 'at_port', origin: 'IN', mode: 'sea', pallets: 8, transitBase: 12.5, stress: [{ kind: 'port_delay', at: 'port', offsetH: 0.5, durH: 2, peakC: 31 }] },
  { productId: 'tomato', scenario: 'average', stage: 'warehouse', origin: 'JO', mode: 'truck', pallets: 4, transitBase: 3.5 },
  { productId: 'tomato', scenario: 'average', stage: 'dispatched', origin: 'EG', mode: 'truck', pallets: 4, transitBase: 12, planned: 'dest-sup-a', stress: [{ kind: 'door_open', at: 'transit', offsetH: 14, durH: 1, peakC: 26 }] },
  { productId: 'tomato', scenario: 'bad', stage: 'warehouse', origin: 'IR', mode: 'sea', pallets: 7, transitBase: 13, stress: [{ kind: 'port_delay', at: 'port', offsetH: 0.5, durH: 4, peakC: 34 }, { kind: 'reefer_failure', at: 'transit', offsetH: 20, durH: 10, peakC: 24 }] },
  { productId: 'tomato', scenario: 'unsafe', stage: 'warehouse', origin: 'EG', mode: 'sea', pallets: 6, transitBase: 12, stress: [{ kind: 'port_delay', at: 'port', offsetH: 0.5, durH: 8, peakC: 38 }] },
  // 1 lettuce, 1 yogurt (preview products)
  { productId: 'lettuce', scenario: 'good', stage: 'warehouse', origin: 'NL', mode: 'air', pallets: 3, transitBase: 1.5 },
  { productId: 'yogurt', scenario: 'bad', stage: 'dispatched', origin: 'SA', mode: 'truck', pallets: 4, transitBase: 4.5, planned: 'dest-gro-a', stress: [{ kind: 'reefer_failure', at: 'transit', offsetH: 4, durH: 7, peakC: 18 }] },
];

const KG_PER_PALLET: Record<string, number> = { chicken: 480, tomato: 520, lettuce: 300, yogurt: 600 };
const ENTRY: Record<Spec['mode'], string> = { truck: 'abu_samra_border', air: 'hamad_airport', sea: 'hamad_port' };

function buildBatch(spec: Spec, idx: number): Batch {
  const product = products.find((p) => p.id === spec.productId)!;
  const prof = PROFILE[spec.productId]!;
  const produce = !!prof.fieldC;
  // milestones in hours since packing
  const fieldH = produce ? uni(1, 3) : 0;
  const precoolH = produce ? uni(1, 2) : 0;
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
    if (h < fieldH) t = uni(prof.fieldC![0], prof.fieldC![1]);
    else if (h < departH) t = prof.packC;
    else if (h < portArrH) t = base + 0.4 * Math.sin(h / 3);
    else if (h < whArrH) t = base + 0.8;
    else if (h < dispatchH) t = base < prof.holdC - 4 ? base : prof.holdC;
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
  let temp = prof.startC;
  const steps = Math.round(endH * (60 / STEP_MIN));
  for (let i = 0; i <= steps; i++) {
    const h = (i * STEP_MIN) / 60;
    const tgt = target(h);
    const tau = h >= fieldH && h < fieldH + precoolH ? 0.35 : 0.5; // hours
    temp += (tgt - temp) * (1 - Math.exp(-(STEP_MIN / 60) / tau));
    const tempC = r1(temp + gauss(0, 0.15));
    const warm = Math.max(0, tempC - prof.holdC - 4);
    const rh = Math.round(Math.min(98, Math.max(50, uni(prof.rh[0], prof.rh[1]) - warm * 0.4 + gauss(0, 0.6))));
    readings.push({ t: iso(packedMs + i * STEP_MIN * 60_000), tempC, rh });
  }

  const at = (h: number) => iso(packedMs + Math.round(h * 4) * (HOUR / 4));
  const events: BatchEvent[] = [{ t: at(0), type: 'packed', place: 'origin' }];
  if (produce) events.push({ t: at(fieldH + precoolH), type: 'precooled', place: 'origin' });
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
  travel: number, base: [number, number, number, number], acceptsUseBy: boolean, priceFactor?: number): Destination {
  return {
    id, name: { en, ar }, type, minDaysOnArrival: minDays, capacityKg: cap, currentStockKg: Math.round(cap * stockPct),
    travelHours: travel, acceptsUseBy,
    salesHistory: { chicken: sales(base[0]), tomato: sales(base[1]), lettuce: sales(base[2]), yogurt: sales(base[3]) },
    ...(priceFactor !== undefined ? { priceFactor } : {}),
  };
}
// Daily kg sold: [chicken, tomato, lettuce, yogurt]. The rescue partner accepts use-by food only under the
// engine's cold-chain rule (ROUTING.rescueUseByMinDays).
const destinations: Destination[] = [
  dest('dest-sup-a', 'Retailer A', 'متجر التجزئة أ', 'supermarket', 5, 2400, 0.55, 1.5, [220, 260, 120, 260], true, 1),
  dest('dest-sup-b', 'Retailer B', 'متجر التجزئة ب', 'supermarket', 3, 1800, 0.4, 3, [160, 190, 90, 200], true, 1),
  dest('dest-sup-c', 'Retailer C', 'متجر التجزئة ج', 'supermarket', 2, 1400, 0.7, 5, [120, 140, 70, 150], true, 1),
  dest('dest-dis-a', 'Discount Market A', 'سوق التخفيضات أ', 'discount', 1, 1200, 0.35, 2, [90, 110, 45, 110], true, 0.6),
  dest('dest-dis-b', 'Discount Market B', 'سوق التخفيضات ب', 'discount', 1, 900, 0.5, 8, [70, 80, 35, 80], true, 0.5),
  dest('dest-res-a', 'Restaurant A', 'مطعم أ', 'restaurant', 1.5, 400, 0.3, 1, [45, 40, 18, 15], true),
  dest('dest-gro-a', 'Grocery A', 'بقالة أ', 'grocery', 2, 500, 0.45, 4, [40, 50, 22, 40], true, 0.9),
  dest('dest-rescue-a', 'Food Rescue Partner A', 'شريك إنقاذ الغذاء أ', 'rescue', 0.5, 900, 0.2, 2.5, [60, 50, 30, 20], true, 0),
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
