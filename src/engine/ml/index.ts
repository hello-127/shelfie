// Trained ML models used by the engine (chat 6). Models are trained offline by scripts/train-*.ts on REAL open data
// and exported to JSON here; the engine only runs inference (pure TS, no dependencies).
import { predictGbm, type GbmModel } from './gbm';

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

export const hasModel = (id: string) => id in registry;
export { predictGbm, trainGbm, type GbmModel } from './gbm';
