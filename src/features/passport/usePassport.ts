// Resolves a batch from the route and runs the engine for it. Owner: chat 4.
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { destinations, getBatch, getBatchByGs1, getProduct } from '../../data';
import { nowFor, withHeatSpike } from '../../data/demo';
import meta from '../../data/meta.json';
import { predictShelfLife, routeBatch } from '../../engine';
import { useStore } from '../../state/store';
import type { Batch, Destination } from '../../types';
import { chartPoints, computeTripStats } from './trip';

export const ANCHOR = meta.anchor;

export function resolveBatch(params: { gtin?: string; batch?: string; batchId?: string }): Batch | undefined {
  if (params.batchId) return getBatch(params.batchId) ?? getBatch(params.batchId.toUpperCase());
  if (params.gtin && params.batch) return getBatchByGs1(params.gtin, decodeURIComponent(params.batch));
  return undefined;
}

export function useDestinations(): Destination[] {
  const overrides = useStore((s) => s.destinationOverrides);
  return useMemo(() => destinations.map((d) => ({ ...d, ...overrides[d.id] })), [overrides]);
}

export function usePassport(baseBatch: Batch | undefined) {
  const dests = useDestinations();
  const spike = useStore((s) => (baseBatch ? s.heatSpikes[baseBatch.id] : undefined));
  return useMemo(() => {
    if (!baseBatch) return undefined;
    const product = getProduct(baseBatch.productId);
    if (!product) return undefined;
    // Demo mode: a simulated heat spike appends readings; "now" moves to the last reading.
    const batch = withHeatSpike(baseBatch, spike);
    const now = nowFor(batch);
    const shelfLife = predictShelfLife(batch.readings, product, { at: now });
    const routing = routeBatch(batch, { product, shelfLife, destinations: dests, now });
    const stats = computeTripStats(batch.readings, product);
    const points = chartPoints(batch.readings, product);
    return { batch, baseBatch, product, shelfLife, routing, stats, points, destinations: dests, spiked: !!spike };
  }, [baseBatch, dests, spike]);
}

export type PassportData = NonNullable<ReturnType<typeof usePassport>>;

/** Locale-aware formatters (Latin digits in both languages, to match the charts). */
export function useFormat() {
  const { i18n } = useTranslation();
  const locale = i18n.language === 'ar' ? 'ar-QA-u-nu-latn' : 'en-GB';
  return useMemo(() => {
    const dt = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Qatar' });
    const day = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', timeZone: 'Asia/Qatar' });
    const time = new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Qatar' });
    let regions: Intl.DisplayNames | undefined;
    try { regions = new Intl.DisplayNames([i18n.language], { type: 'region' }); } catch { /* old browser */ }
    const n1 = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 });
    const n0 = new Intl.NumberFormat(locale, { maximumFractionDigits: 0 });
    return {
      dateTime: (v: string | number) => dt.format(new Date(v)),
      day: (v: number) => day.format(new Date(v)),
      time: (v: number) => time.format(new Date(v)),
      country: (code: string) => regions?.of(code) ?? code,
      n1: (v: number) => n1.format(v),
      n0: (v: number) => n0.format(v),
    };
  }, [locale, i18n.language]);
}

/** "3–6 days", "About 4 days" or "Used up" for a p10..p90 range. */
export function useRangeText() {
  const { t } = useTranslation('passport');
  const f = useFormat();
  return (lo: number, hi: number) => {
    const a = Math.max(0, Math.round(lo));
    const b = Math.max(0, Math.round(hi));
    if (hi < 0.5) return t('hero.usedUp');
    if (a === b) return t('hero.single', { n: f.n0(b) });
    return t('hero.range', { min: f.n0(a), max: f.n0(b) });
  };
}
