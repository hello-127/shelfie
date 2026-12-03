import { describe, expect, it } from 'vitest';
import { batches, getProduct } from '../../data';
import { makeHeatSpike, nowFor, withHeatSpike } from '../../data/demo';
import { predictShelfLife } from '../shelfLife';
import { fruitRiskMultiplier, meatEpisodes, meatTvcModel } from './adjust';

describe('ML models inside the shelf-life prediction', () => {
  it('meat model was tested on unseen beef samples and beats guessing', () => {
    const m = meatTvcModel.metrics!;
    expect(m.maeLogCfu!).toBeLessThan(m.baselineMaeLogCfu! / 3);
    expect(m.spoiledAccuracy!).toBeGreaterThan(m.baselineSpoiledAccuracy!);
  });

  it('fruit model only applies inside its training range', () => {
    expect(fruitRiskMultiplier('tomato', 25, 95)!.m).toBeGreaterThan(2);
    expect(fruitRiskMultiplier('tomato', 11, 90)).toBeUndefined();
    expect(fruitRiskMultiplier('chicken', 25, 95)).toBeUndefined();
  });

  it('no hot spell, no meat model: normal chicken batches use the formula only', () => {
    const b = batches.find((x) => x.id === 'SHF-CHI-001')!;
    expect(meatEpisodes('chicken', b.readings)).toHaveLength(0);
  });

  it('heat spike on chicken: the meat model scores the hot hours and the prediction changes', () => {
    const b0 = batches.find((x) => x.id === 'SHF-CHI-001')!;
    const b = withHeatSpike(b0, makeHeatSpike(b0));
    const p = getProduct('chicken')!;
    const before = predictShelfLife(b0.readings, p, { packedAt: b0.packedAt, at: nowFor(b0) });
    const after = predictShelfLife(b.readings, p, { packedAt: b.packedAt, at: nowFor(b) });
    const ai = after.reasons.find((r) => r.code === 'ml_meat_bacteria');
    expect(ai).toBeDefined();
    expect(Number(ai!.params!.to)).toBeGreaterThanOrEqual(Number(ai!.params!.from));
    expect(after.p50).toBeLessThan(before.p50);
    expect(after.safe).toBe(true);
  });
});
