// Shelfie engine - pure TypeScript, no React. Owner: chat 2.
// "AI predicts, the engine decides, a human approves."
// Public API (signatures are a contract with the UI chats; only ADD, never change):
//   predictShelfLife(readings, product, opts) · forecastDemand(dest, productId, horizon) · routeBatch(batch, ctx)
//   fefoSort(items) · computeImpact(approved) · evaluateAlerts(batch, product, opts?)
// Model description, sources and limits: docs/model.md. Constants: ./constants.ts.

export { predictShelfLife, freshnessLabel, confidenceFromSpread, humidityLowFactor, longestRunAboveHours } from './shelfLife';
export type { PredictOptions } from './shelfLife';
export { forecastDemand, fitHoltWinters, hwForecast, demandOverDays } from './demand';
export type { HoltWintersFit } from './demand';
export { routeBatch, markdownPriceFactor, decisionFor, travelDays } from './routing';
export type { RouteContext, RoutingConfig } from './routing';
export { fefoSort, fefoSortFlagged, fefoFlag } from './fefo';
export type { FefoFlag } from './fefo';
export { computeImpact } from './impact';
export type { ApprovedItem } from './impact';
export { evaluateAlerts } from './alerts';
export type { AlertOptions } from './alerts';
export * as engineConstants from './constants';
