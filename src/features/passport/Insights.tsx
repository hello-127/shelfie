// "Get insights" expandable panel: full chart, explanation, routing comparison, watchlist. Owner: chat 4.
import { AnimatePresence, motion } from 'framer-motion';
import { Check, ChevronDown, Lightbulb, Plus, Route, Sparkles, X } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Badge, Button, Card } from '../../components/ui';
import { useStore } from '../../state/store';
import type { Destination, ReasonCode, RouteOption } from '../../types';
import { FullTripChart } from './TripCharts';
import { batchRiskEvents, idealBand } from './trip';
import { type PassportData, useFormat } from './usePassport';

/** Translate an engine reason code; unknown codes fall back to a neutral sentence. */
export function useReason() {
  const { t } = useTranslation('passport');
  return (r: ReasonCode) => t(`reasons.${r.code}`, { ...r.params, defaultValue: t('reasons.unknown', { code: r.code }) });
}

export function InsightsSection({ d }: { d: PassportData }) {
  const { t } = useTranslation('passport');
  const [open, setOpen] = useState(false);
  return (
    <Card className="p-0">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-controls="insights-panel"
        data-testid="get-insights"
        className="flex w-full items-center gap-3 rounded-2xl bg-coral-dark px-5 py-4 text-start text-white transition-colors hover:bg-coral-deep"
      >
        <Sparkles size={20} aria-hidden />
        <span className="flex-1">
          <span className="block font-heading text-lg font-bold">{open ? t('insights.hide') : t('insights.show')}</span>
          <span className="block text-xs text-white">{t('insights.subtitle')}</span>
        </span>
        <motion.span animate={{ rotate: open ? 180 : 0 }}><ChevronDown aria-hidden /></motion.span>
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            id="insights-panel"
            key="insights"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.4, ease: [0.25, 0.8, 0.25, 1] }}
            className="overflow-hidden"
          >
            <div className="space-y-6 px-5 pb-6 pt-5">
              <section>
                <h3 className="mb-3 text-lg font-semibold">{t('insights.chartTitle')}</h3>
                <FullTripChart points={d.points} band={idealBand(d.product)} excursions={d.stats.excursions} />
              </section>
              <Explanation d={d} />
              <Routing d={d} />
              <WatchButton batchId={d.batch.id} />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </Card>
  );
}

function Explanation({ d }: { d: PassportData }) {
  const { t } = useTranslation('passport');
  const f = useFormat();
  const reason = useReason();
  const band = idealBand(d.product);
  const items: string[] = [];
  if (d.stats.hoursTooWarm > 0.25) {
    items.push(t('explain.tooWarm', { h: f.n1(d.stats.hoursTooWarm), hi: band.hi, max: f.n1(d.stats.maxTemp) }));
  }
  for (const e of batchRiskEvents(d.batch)) {
    items.push(t(`explain.event_${e.type}`, { time: f.dateTime(e.t), place: t(`places.${e.place ?? 'in_transit'}`, { defaultValue: e.place ?? '' }) }));
  }
  if (d.stats.hoursHumidityOff > 1) {
    items.push(t('explain.humidity', { h: f.n0(d.stats.hoursHumidityOff), lo: d.product.humidityOptimal[0], hi: d.product.humidityOptimal[1] }));
  }
  const engine = d.shelfLife.reasons.map(reason);
  return (
    <section>
      <h3 className="mb-2 flex items-center gap-2 text-lg font-semibold"><Lightbulb size={18} className="text-amber" aria-hidden />{t('explain.title')}</h3>
      {items.length === 0 ? (
        <p className="text-sm text-ink/80">{t('explain.allGood', { lo: band.lo, hi: band.hi })}</p>
      ) : (
        <ul className="list-disc space-y-1.5 ps-5 text-sm text-ink/80">{items.map((s) => <li key={s}>{s}</li>)}</ul>
      )}
      {engine.length > 0 && (
        <div className="mt-3 rounded-xl bg-cream px-4 py-3 text-sm">
          <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-ink/70">{t('explain.model')}</p>
          <ul className="space-y-1">{engine.map((s, i) => <li key={i}>{s}</li>)}</ul>
        </div>
      )}
    </section>
  );
}

interface Row {
  dest: Destination | undefined;
  option: RouteOption;
  recommended: boolean;
  estimated: boolean;
}

function buildRows(d: PassportData): Row[] {
  const { routing, destinations, shelfLife, product } = d;
  const byId = new Map(destinations.map((x) => [x.id, x]));
  const engineOpts = [routing.recommended, ...routing.alternatives];
  const seen = new Set(engineOpts.map((o) => o.destinationId));
  const rows: Row[] = engineOpts.map((o, i) => ({ dest: o.destinationId ? byId.get(o.destinationId) : undefined, option: o, recommended: i === 0, estimated: false }));
  // Destinations the engine did not score: show a transparent arrival estimate so ALL are compared.
  for (const dest of destinations) {
    if (seen.has(dest.id)) continue;
    const days = shelfLife.p50 - dest.travelHours / 24;
    const reasons: ReasonCode[] = [];
    if (!shelfLife.safe) reasons.push({ code: 'ui_unsafe' });
    if (product.dateType === 'use_by' && !dest.acceptsUseBy) reasons.push({ code: 'ui_no_use_by' });
    if (days < dest.minDaysOnArrival) reasons.push({ code: 'ui_below_min', params: { min: dest.minDaysOnArrival } });
    rows.push({
      dest,
      estimated: true,
      recommended: false,
      option: {
        destinationId: dest.id,
        decision: dest.type === 'rescue' ? 'rescue' : dest.type === 'discount' ? 'discount' : 'supermarket',
        score: 0,
        daysLeftOnArrival: days,
        allocatedKg: 0,
        feasible: reasons.length === 0,
        reasons: reasons.length ? reasons : [{ code: 'ui_meets_min', params: { min: dest.minDaysOnArrival } }],
      },
    });
  }
  const head = rows.slice(0, 1);
  const rest = rows.slice(1).sort((a, b) => Number(b.option.feasible) - Number(a.option.feasible) || b.option.daysLeftOnArrival - a.option.daysLeftOnArrival);
  return [...head, ...rest];
}

function Routing({ d }: { d: PassportData }) {
  const { t, i18n } = useTranslation('passport');
  const f = useFormat();
  const reason = useReason();
  const lang = i18n.language === 'ar' ? 'ar' : 'en';
  const rows = buildRows(d);
  return (
    <section>
      <h3 className="mb-1 flex items-center gap-2 text-lg font-semibold"><Route size={18} className="text-coral-dark" aria-hidden />{t('routing.title')}</h3>
      <p className="mb-3 text-xs text-ink/70">{t('common:motto')}</p>
      <ul className="space-y-2" data-testid="routing-list">
        {rows.map((r, i) => {
          const o = r.option;
          const name = r.dest ? r.dest.name[lang] : t(`decision.${o.decision}`);
          return (
            <motion.li
              key={`${o.destinationId ?? o.decision}-${i}`}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.04 * i }}
              className={`rounded-xl px-4 py-3 ${r.recommended ? 'bg-coral/10 ring-2 ring-coral' : 'bg-cream'}`}
            >
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-semibold">{name}</span>
                {r.recommended && <Badge tone="coral">{t('routing.recommended')}</Badge>}
                {r.dest && <Badge tone="neutral">
                  {t(`destType.${r.dest.type}`)}
                </Badge>}
                {r.estimated && <Badge tone="amber">{t('routing.estimate')}</Badge>}
                <span className={`ms-auto inline-flex items-center gap-1 text-sm font-semibold ${o.feasible ? 'text-fresh-green-ink' : 'text-fresh-red'}`}>
                  {o.feasible ? <Check size={15} aria-hidden /> : <X size={15} aria-hidden />}
                  {o.feasible ? t('routing.feasible') : t('routing.notFeasible')}
                </span>
              </div>
              <p className="mt-1 text-xs text-ink/70">
                {t('routing.arrival', { days: f.n1(Math.max(0, o.daysLeftOnArrival)) })}
                {r.dest && ` · ${t('routing.min', { days: r.dest.minDaysOnArrival })} · ${t('routing.travel', { h: r.dest.travelHours })}`}
                {o.allocatedKg > 0 && ` · ${t('routing.kg', { kg: f.n0(o.allocatedKg) })}`}
                {o.priceFactor != null && ` · ${t('routing.price', { pct: f.n0(o.priceFactor * 100) })}`}
              </p>
              {o.reasons.length > 0 && <p className="mt-1 text-xs text-ink/80">{o.reasons.map(reason).join(' · ')}</p>}
            </motion.li>
          );
        })}
      </ul>
      {d.routing.reasons.length > 0 && (
        <p className="mt-3 text-xs text-ink/70">{d.routing.reasons.map(reason).join(' · ')}</p>
      )}
    </section>
  );
}

function WatchButton({ batchId }: { batchId: string }) {
  const { t } = useTranslation('passport');
  const watching = useStore((s) => s.watchlist.includes(batchId));
  const toggle = useStore((s) => s.toggleWatch);
  return (
    <div className="flex flex-wrap items-center gap-3">
      <Button variant={watching ? 'secondary' : 'primary'} onClick={() => toggle(batchId)} data-testid="add-to-analysis" aria-pressed={watching}>
        {watching ? <Check size={16} aria-hidden /> : <Plus size={16} aria-hidden />}
        {watching ? t('insights.added') : t('insights.add')}
      </Button>
      <span className="text-xs text-ink/70">{t('insights.addHint')}</span>
    </div>
  );
}
