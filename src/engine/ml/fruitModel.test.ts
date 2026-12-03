import { describe, expect, it } from 'vitest';
import { fruitSpoilageModel, fruitSpoilageRisk } from '.';

describe('Python-trained fruit spoilage model', () => {
  it('loads with honest held-out metrics', () => {
    expect(fruitSpoilageModel.trees.length).toBeGreaterThan(50);
    expect(fruitSpoilageModel.metrics?.accuracy).toBeGreaterThan(0.85);
    expect(fruitSpoilageModel.metrics?.accuracy).toBeGreaterThan((fruitSpoilageModel.metrics?.baselineAccuracy ?? 1) + 0.2);
  });
  it('scores tomatoes and flags out-of-range inputs', () => {
    const r = fruitSpoilageRisk('Tomato', 24, 85);
    expect(r?.inRange).toBe(true);
    expect(r!.pBad).toBeGreaterThanOrEqual(0);
    expect(r!.pBad).toBeLessThanOrEqual(1);
    expect(fruitSpoilageRisk('Tomato', 11, 90)?.inRange).toBe(false);
    expect(fruitSpoilageRisk('Strawberry', 20, 90)).toBeUndefined();
  });
});
