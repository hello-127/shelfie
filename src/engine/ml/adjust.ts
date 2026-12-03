// How the Python-trained models feed the shelf-life prediction (chat 6).
// The science formula is the baseline everywhere. A model only takes over for readings INSIDE the range it was
// trained on (trees cannot extrapolate), so outside that range the formula decides alone.
//  - Fruit model (Mendeley fruit spoilage data): its "chance of going bad" speeds up the clock for warm storage hours.
//  - Meat model (Mendeley beef e-nose data): for hot spells (cold chain broken, >= 29 °C) it predicts the real
//    bacteria growth, which replaces the formula's estimate for those hours.
import type { Reading } from '../../types';
import { predictGbm, type GbmModel } from './gbm';
import { fruitSpoilageModel, fruitSpoilageRisk } from './index';
import meatModelJson from './models/meat_tvc.json';

export const meatTvcModel = meatModelJson as unknown as GbmModel;

/** Which model applies to which Shelfie product. */
const FRUIT_FOR_PRODUCT: Record<string, string> = { tomato: 'Tomato' };
const MEAT_PRODUCTS = new Set(['chicken']);

/** Extra speed-up of the clock at 100 % predicted spoilage chance (x3 at pBad = 1). */
export const FRUIT_RISK_WEIGHT = 2;
/** Only count the fruit model as "used" when it sees at least this chance of spoilage. */
const FRUIT_REPORT_MIN = 0.1;

export const hasFruitModel = (productId: string) => productId in FRUIT_FOR_PRODUCT;
export const hasMeatModel = (productId: string) => MEAT_PRODUCTS.has(productId);

/** Rate multiplier from the fruit model for one reading, or undefined when the model does not apply. */
export function fruitRiskMultiplier(productId: string, tC: number, rh: number): { m: number; pBad: number } | undefined {
  const fruit = FRUIT_FOR_PRODUCT[productId];
  if (!fruit) return undefined;
  const r = fruitSpoilageRisk(fruit, tC, rh, fruitSpoilageModel);
  if (!r || !r.inRange) return undefined;
  return { m: 1 + FRUIT_RISK_WEIGHT * r.pBad, pBad: r.pBad };
}
export const fruitRiskCounts = (pBad: number) => pBad >= FRUIT_REPORT_MIN;

export interface MeatEpisode {
  /** Index range of readings in the hot spell (inclusive). */
  from: number;
  to: number;
  hours: number;
  /** Predicted bacteria (log10 CFU/g) at the start and end of the spell. */
  tvcStart: number;
  tvcEnd: number;
  /** Share of the whole shelf life used by the spell, from the model. */
  fracUsed: number;
}

const meatRange = () => meatTvcModel.ranges?.meat;
const SPOILED_TVC = () => meatTvcModel.metrics?.spoiledTvc ?? 4.95;

/** Bacteria count predicted by the meat model after `hours` out of the cold chain. */
export function meatTvc(hours: number, tempC: number, meanTempC: number, rh: number): number {
  const r = meatRange();
  const clampRh = r?.humidityPct ? Math.min(r.humidityPct[1], Math.max(r.humidityPct[0], rh)) : rh;
  return predictGbm(meatTvcModel, [hours, tempC, meanTempC, clampRh]);
}

/** Hot spells (cold chain broken, inside the model's temperature range) and the shelf life the model says they used. */
export function meatEpisodes(productId: string, readings: Reading[], endMs?: number): MeatEpisode[] {
  if (!hasMeatModel(productId)) return [];
  const range = meatRange()?.temperatureC;
  if (!range) return [];
  const hot = (t: number) => t >= Math.floor(range[0]) && t <= range[1];
  const maxHours = meatRange()?.hoursOut?.[1] ?? 36;
  const out: MeatEpisode[] = [];
  let i = 0;
  while (i < readings.length) {
    if (!hot(readings[i]!.tempC)) { i++; continue; }
    let j = i;
    while (j + 1 < readings.length && hot(readings[j + 1]!.tempC)) j++;
    const start = Date.parse(readings[i]!.t);
    const next = readings[j + 1];
    const end = next ? Date.parse(next.t) : (endMs ?? Date.parse(readings[j]!.t));
    const hours = Math.min(maxHours, Math.max(0, end - start) / 3_600_000);
    let sum = 0;
    for (let k = i; k <= j; k++) sum += readings[k]!.tempC;
    const first = readings[i]!;
    const lastR = readings[j]!;
    const tvcStart = meatTvc(0, first.tempC, first.tempC, first.rh);
    const tvcEnd = Math.max(tvcStart, meatTvc(hours, lastR.tempC, sum / (j - i + 1), lastR.rh));
    const budget = Math.max(SPOILED_TVC() - tvcStart, 0.1);
    out.push({ from: i, to: j, hours, tvcStart, tvcEnd, fracUsed: Math.min(1, (tvcEnd - tvcStart) / budget) });
    i = j + 1;
  }
  return out;
}
