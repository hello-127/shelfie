// Formatting helpers for the dashboard (all text goes through i18n). Owner: chat 3.
import { useTranslation } from 'react-i18next';
import type { Lang, Localized, ReasonCode, ShelfLifeResult } from '../../types';

export function useDashT() {
  const { t, i18n } = useTranslation('dashboard');
  const lang: Lang = i18n.language === 'ar' ? 'ar' : 'en';
  // Latin digits in Arabic too, to match the passport and the charts.
  const locale = lang === 'ar' ? 'ar-QA-u-nu-latn' : 'en-GB';

  const name = (l: Localized | undefined) => (l ? l[lang] : '');
  const num = (n: number, digits = 0) => n.toLocaleString(locale, { maximumFractionDigits: digits });
  const kg = (n: number) => t('unit.kg', { n: num(n) });
  const days = (n: number) => t('unit.days', { n: num(Math.max(0, n), 1) });

  /** "4-6 days (high confidence)" using the p10-p90 band. */
  const daysRange = (s: ShelfLifeResult) =>
    t('daysRange', {
      min: num(Math.max(0, Math.floor(s.p10))),
      max: num(Math.max(0, Math.ceil(s.p90))),
      confidence: t(`confidence.${s.confidence}`),
    });

  /** Reason codes come from the engine as {code, params}; unknown codes fall back to a readable form. */
  const reason = (r: ReasonCode) => {
    const params: Record<string, string | number> = {};
    for (const [k, v] of Object.entries(r.params ?? {})) params[k] = typeof v === 'number' ? num(v, 1) : String(v);
    const fallback = r.code.replace(/[_.-]+/g, ' ') + (Object.keys(params).length ? ` (${Object.entries(params).map(([k, v]) => `${k}: ${v}`).join(', ')})` : '');
    // Engine reason codes are translated once, in passport.json `reasons.*` (shared with the passport).
    return t(`passport:reasons.${r.code}`, { ...params, defaultValue: t(`reason.${r.code}`, { ...params, defaultValue: fallback }) });
  };

  const dateTime = (iso: string) =>
    new Date(iso).toLocaleString(locale, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Qatar' });
  const time = (iso: string) => new Date(iso).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Qatar' });

  return { t, lang, locale, name, num, kg, days, daysRange, reason, dateTime, time };
}

/** Passport short link for a batch (route owned by chat 4). */
export const passportHref = (batchId: string) => `/p/${encodeURIComponent(batchId)}`;
