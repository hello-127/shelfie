// Trained ML models used by the engine (chat 6). Models are trained offline in Python (ml/train_*.py, scikit-learn) on REAL open data
// and exported to JSON here; the engine only runs inference (pure TS, no dependencies).
import { predictGbm, type GbmModel } from './gbm';
import fruitModel from './models/fruit_spoilage.json';

const registry: Record<string, GbmModel> = {};

/** Register a trained growth-rate model (features: [temperatureC]). */
export function registerModel(id: string, model: GbmModel) {
  registry[id] = model;
}

/** Predicted growth rate (model units, e.g. sqrt(mu) or mu per hour) at temperature tC. 0 if the model is missing. */
export function mlGrowthRate(id: string, tC: number): number {
  const m = registry[id];
  if (!m) return 0;
  const y = predictGbm(m, [tC]);
  return m.target === 'sqrt_mu' ? Math.max(0, y) ** 2 : Math.max(0, y);
}

/** Fruit spoilage model (Python-trained, see ml/train_fruit.py). */
export const fruitSpoilageModel = fruitModel as unknown as GbmModel;

export interface SpoilageRisk {
  /** Chance (0-1) the fruit is "bad" at these conditions. */
  pBad: number;
  /** Inputs fall inside the training data range for this fruit. */
  inRange: boolean;
  range?: { temperatureC: [number, number]; humidityPct: [number, number] };
}

/** Chance of spoilage for a fruit (e.g. "Tomato") stored at tC and rh %. Undefined if the fruit is not in the model. */
export function fruitSpoilageRisk(fruit: string, tC: number, rh: number, m: GbmModel = fruitSpoilageModel): SpoilageRisk | undefined {
  const cats = m.categories?.fruit ?? [];
  if (!cats.includes(fruit)) return undefined;
  const x = [...cats.map((c) => (c === fruit ? 1 : 0)), tC, rh];
  const r = m.ranges?.[fruit];
  const inR = (v: number, b?: [number, number]) => !b || (v >= b[0] && v <= b[1]);
  const range = r?.temperatureC && r.humidityPct ? { temperatureC: r.temperatureC, humidityPct: r.humidityPct } : undefined;
  return { pBad: predictGbm(m, x), inRange: inR(tC, r?.temperatureC) && inR(rh, r?.humidityPct), range };
}

export const hasModel = (id: string) => id in registry;
export { predictGbm, trainGbm, type GbmModel } from './gbm';
