// Simulated suppliers (farms / packers abroad) and how a shipped order becomes a batch. ALL DATA IS SIMULATED.
// The supplier packs the order, creates the batch and its Shelfie Passport QR, and ships it to the distributor.
import type { Batch, BatchEvent, ProductProfile, Reading } from '../types';
import meta from './meta.json';

export interface SupplierProduct {
  productId: string;
  /** Most kg the supplier can ship in one order. */
  maxKg: number;
}

export interface Supplier {
  id: string;
  name: { en: string; ar: string };
  /** ISO country code. */
  origin: string;
  products: SupplierProduct[];
}

export const suppliers: Supplier[] = [
  {
    id: 'sup-a',
    name: { en: 'Supplier A', ar: 'المورّد أ' },
    origin: 'SA',
    products: [{ productId: 'chicken', maxKg: 3000 }, { productId: 'tomato', maxKg: 2000 }],
  },
  {
    id: 'sup-b',
    name: { en: 'Supplier B', ar: 'المورّد ب' },
    origin: 'JO',
    products: [{ productId: 'tomato', maxKg: 4000 }],
  },
  {
    id: 'sup-c',
    name: { en: 'Supplier C', ar: 'المورّد ج' },
    origin: 'TR',
    products: [{ productId: 'chicken', maxKg: 2500 }],
  },
];

export const getSupplier = (id: string) => suppliers.find((s) => s.id === id);

/** Order from a distributor to a supplier. */
export interface SupplyOrder {
  id: string;
  supplierId: string;
  productId: string;
  kg: number;
  /** pending = waiting for the supplier; shipped = batch + passport created. */
  status: 'pending' | 'accepted' | 'declined' | 'shipped';
  orderedAt: string;
  respondedAt?: string;
  /** Set when shipped. */
  batchId?: string;
}

const CODE: Record<string, string> = { chicken: 'CHI', tomato: 'TOM', lettuce: 'LET', yogurt: 'YOG' };
const STEP_MIN = 15;
const PACKED_HOURS_AGO = 8;
const PALLET_KG = 480;

/** ISO time without milliseconds, like the generated data. */
const iso = (ms: number) => new Date(ms).toISOString().replace('.000Z', 'Z');

/** Small seeded random numbers (same order id = same trace). */
function seeded(text: string) {
  let h = 2166136261;
  for (const ch of text) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507) ^ Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h >>>= 0) % 10000) / 10000;
  };
}

/** Batch id and lot for the n-th batch overall (existing data ends at 017). */
export function batchIdFor(productId: string, n: number) {
  const code = CODE[productId] ?? productId.slice(0, 3).toUpperCase();
  const num = String(n).padStart(3, '0');
  return { id: `SHF-${code}-${num}`, lot: `L2612-${code}${num}` };
}

/**
 * The batch a supplier creates when it ships an order: packed 8 h before the simulated "now", pre-cooled to the
 * product's ideal temperature, now in transit with a live (simulated) sensor link. Readings every 15 min.
 */
export function makeShippedBatch(order: SupplyOrder, supplier: Supplier, product: ProductProfile, n: number, now = meta.anchor): Batch {
  const rand = seeded(order.id);
  const { id, lot } = batchIdFor(product.id, n);
  const end = Date.parse(now);
  const start = end - PACKED_HOURS_AGO * 3_600_000;
  const steps = (PACKED_HOURS_AGO * 60) / STEP_MIN;
  const ideal = product.idealTempC;
  const [rhLo, rhHi] = product.humidityOptimal;
  const readings: Reading[] = [];
  for (let i = 0; i <= steps; i++) {
    const preCool = Math.max(0, 1 - i / 8) * 6; // first 2 h: from ideal + 6 °C down to ideal
    const tempC = ideal + preCool + (rand() - 0.5) * 0.8;
    const rh = rhLo + (rhHi - rhLo) * (0.3 + rand() * 0.5);
    readings.push({ t: iso(start + i * STEP_MIN * 60_000), tempC: Math.round(tempC * 10) / 10, rh: Math.round(rh) });
  }
  const events: BatchEvent[] = [
    { t: iso(start), type: 'packed', place: 'origin' },
    { t: iso(start + 2 * 3_600_000), type: 'departed', place: 'origin' },
  ];
  return {
    id,
    gtin: product.gtin,
    lot,
    productId: product.id,
    origin: supplier.origin,
    packedAt: iso(start),
    quantityKg: order.kg,
    pallets: Math.max(1, Math.ceil(order.kg / PALLET_KG)),
    importerId: 'importer-a',
    connectivity: 'live',
    stage: 'in_transit',
    readings,
    events,
    scenario: 'excellent',
  };
}
