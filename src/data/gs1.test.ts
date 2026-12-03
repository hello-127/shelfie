import { describe, expect, it } from 'vitest';
import { digitalLinkPath, gs1CheckDigit, isValidGtin } from './gs1';
import { batches, products } from './index';

describe('gs1', () => {
  it('computes known check digits', () => {
    expect(gs1CheckDigit('629104150021')).toBe(3); // EAN-13 6291041500213
    expect(isValidGtin('00012345600012')).toBe(true);
    expect(isValidGtin('00012345600013')).toBe(false);
  });
  it('all demo GTINs are valid and batches link to products', () => {
    for (const p of products) expect(isValidGtin(p.gtin)).toBe(true);
    for (const b of batches) {
      expect(isValidGtin(b.gtin)).toBe(true);
      expect(products.find((p) => p.id === b.productId)?.gtin).toBe(b.gtin);
    }
    expect(digitalLinkPath('00012345600012', 'L1')).toBe('/01/00012345600012/10/L1');
  });
  it('dataset has the agreed shape', () => {
    expect(batches).toHaveLength(17);
    expect(batches.filter((b) => b.productId === 'chicken')).toHaveLength(8);
    expect(batches.filter((b) => b.productId === 'tomato')).toHaveLength(7);
    expect(batches.filter((b) => b.stage === 'in_transit' && b.connectivity === 'live')).toHaveLength(3);
  });
});
