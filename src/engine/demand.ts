// Demand forecast: additive Holt-Winters (damped trend, 7-day season for the Qatar Fri/Sat weekend),
// smoothing parameters chosen by a small grid search on one-step-ahead squared error.
// NOTE: Round 2 replaces this with an ML model trained on real retailer POS data
// (promotions, holidays/Ramadan, weather, price), keeping this as the fallback baseline.
import type { DemandForecast, Destination, SalesPoint } from '../types';
import { DEMAND } from './constants';
import { DAY_MS, round1 } from './random';

export interface HoltWintersFit {
  level: number;
  trend: number;
  /** Seasonal component indexed by (t mod m), t counted from the first history point. */
  season: number[];
  alpha: number;
  beta: number;
  gamma: number;
  /** One-step-ahead residual standard deviation. */
  sigma: number;
  n: number;
}

const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);

function runHW(y: number[], m: number, alpha: number, beta: number, gamma: number, phi: number) {
  let level = mean(y.slice(0, m));
  let trend = y.length >= 2 * m ? (mean(y.slice(m, 2 * m)) - level) / m : 0;
  const season = y.slice(0, m).map((v) => v - level);
  let sse = 0;
  let count = 0;
  for (let t = m; t < y.length; t++) {
    const yt = y[t]!;
    const si = t % m;
    const s = season[si]!;
    const f = level + phi * trend + s;
    sse += (yt - f) ** 2;
    count++;
    const newLevel = alpha * (yt - s) + (1 - alpha) * (level + phi * trend);
    trend = beta * (newLevel - level) + (1 - beta) * phi * trend;
    season[si] = gamma * (yt - newLevel) + (1 - gamma) * s;
    level = newLevel;
  }
  return { level, trend, season, sse, count };
}

/** Fit additive Holt-Winters; null when there is less than two full seasons of history. */
export function fitHoltWinters(y: number[], m = DEMAND.seasonLength): HoltWintersFit | null {
  if (y.length < 2 * m) return null;
  let best: (ReturnType<typeof runHW> & { alpha: number; beta: number; gamma: number }) | null = null;
  for (const alpha of DEMAND.alphaGrid)
    for (const beta of DEMAND.betaGrid)
      for (const gamma of DEMAND.gammaGrid) {
        const r = runHW(y, m, alpha, beta, gamma, DEMAND.trendDamping);
        if (!best || r.sse < best.sse) best = { ...r, alpha, beta, gamma };
      }
  if (!best) return null;
  return {
    level: best.level, trend: best.trend, season: best.season,
    alpha: best.alpha, beta: best.beta, gamma: best.gamma,
    sigma: Math.sqrt(best.sse / Math.max(1, best.count)), n: y.length,
  };
}

/** h-step-ahead point forecast (h >= 1). */
export function hwForecast(fit: HoltWintersFit, h: number, m = DEMAND.seasonLength): number {
  const phi = DEMAND.trendDamping;
  let damp = 0;
  for (let i = 1; i <= h; i++) damp += phi ** i;
  return fit.level + damp * fit.trend + (fit.season[(fit.n + h - 1) % m] ?? 0);
}

function nextDate(points: SalesPoint[]): string | undefined {
  const last = points[points.length - 1];
  if (!last) return undefined;
  return new Date(Date.parse(`${last.date}T00:00:00Z`) + DAY_MS).toISOString().slice(0, 10);
}

/** Daily demand forecast (kg) for a product at a destination, with an ~80% prediction interval. */
export function forecastDemand(destination: Destination, productId: string, horizonDays = 7): DemandForecast {
  const h = Math.max(0, Math.floor(horizonDays));
  const history = [...(destination.salesHistory[productId] ?? [])].sort((a, b) => a.date.localeCompare(b.date));
  const y = history.map((p) => p.kg);
  const base = { destinationId: destination.id, productId, startDate: nextDate(history) };

  if (y.length === 0) {
    const zeros = new Array<number>(h).fill(0);
    return { ...base, dailyKg: zeros, totalKg: 0, lowerKg: zeros, upperKg: zeros, method: 'none' };
  }

  const fit = fitHoltWinters(y);
  let daily: number[];
  let lower: number[];
  let upper: number[];
  let method: DemandForecast['method'];
  if (fit) {
    daily = [];
    lower = [];
    upper = [];
    for (let k = 1; k <= h; k++) {
      const f = Math.max(0, hwForecast(fit, k));
      const half = DEMAND.intervalZ * fit.sigma * Math.sqrt(1 + (k - 1) * fit.alpha ** 2);
      daily.push(round1(f));
      lower.push(round1(Math.max(0, f - half)));
      upper.push(round1(f + half));
    }
    method = 'holt_winters';
  } else {
    // Too little history for a seasonal model: flat mean of the last week.
    const recent = y.slice(-DEMAND.seasonLength);
    const mu = mean(recent);
    const sd = Math.sqrt(mean(recent.map((v) => (v - mu) ** 2)));
    daily = new Array<number>(h).fill(round1(mu));
    lower = new Array<number>(h).fill(round1(Math.max(0, mu - DEMAND.intervalZ * sd)));
    upper = new Array<number>(h).fill(round1(mu + DEMAND.intervalZ * sd));
    method = 'mean';
  }
  return { ...base, dailyKg: daily, totalKg: round1(daily.reduce((a, b) => a + b, 0)), lowerKg: lower, upperKg: upper, method };
}

/** Expected demand over a possibly fractional number of days (partial last day is pro-rated). */
export function demandOverDays(forecast: DemandForecast, days: number): number {
  let total = 0;
  for (let i = 0; i < forecast.dailyKg.length && i < days; i++) total += (forecast.dailyKg[i] ?? 0) * Math.min(1, days - i);
  return total;
}
