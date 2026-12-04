import { describe, expect, it } from 'vitest';
import { predictShelfLife } from '../engine';
import { getBatch, getBatchByGs1, getProduct, setShippedBatches } from './index';
import { isValidGtin } from './gs1';
import { batchIdFor, makeShippedBatch, suppliers, type SupplyOrder } from './suppliers';
import meta from './meta.json';

const order: SupplyOrder = { id: 'PO-TEST', supplierId: 'sup-a', productId: 'chicken', kg: 1000, status: 'accepted', orderedAt: meta.anchor };

describe('supplier shipping', () => {
  const supplier = suppliers[0]!;
  const chicken = getProduct('chicken')!;
  const batch = makeShippedBatch(order, supplier, chicken, 18);

  it('numbers new batches after the generated ones', () => {
    expect(batchIdFor('chicken', 18)).toEqual({ id: 'SHF-CHI-018', lot: 'L2612-CHI018' });
    expect(batch.id).toBe('SHF-CHI-018');
    expect(batch.gtin).toBe(chicken.gtin);
    expect(isValidGtin(batch.gtin)).toBe(true);
  });

  it('is a fresh, in-transit batch with a live sensor trace ending at the simulated now', () => {
    expect(batch.stage).toBe('in_transit');
    expect(batch.connectivity).toBe('live');
    expect(batch.origin).toBe(supplier.origin);
    expect(batch.quantityKg).toBe(1000);
    expect(batch.readings.at(-1)?.t).toBe(meta.anchor);
    expect(batch.readings.length).toBe(33); // 8 h every 15 min
    const sl = predictShelfLife(batch.readings, chicken, { at: meta.anchor });
    expect(sl.safe).toBe(true);
    expect(sl.label).toBe('green');
  });

  it('gives the same trace for the same order (seeded)', () => {
    expect(makeShippedBatch(order, supplier, chicken, 18).readings).toEqual(batch.readings);
  });

  it('can be found by id and by its QR (GS1) once shipped', () => {
    expect(getBatch(batch.id)).toBeUndefined();
    setShippedBatches([batch]);
    expect(getBatch(batch.id)?.lot).toBe(batch.lot);
    expect(getBatchByGs1(batch.gtin, batch.lot)?.id).toBe(batch.id);
    setShippedBatches([]);
  });
});
