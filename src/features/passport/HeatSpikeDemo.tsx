// Demo mode (chat 6): "Simulate heat spike" on a live in-transit batch, importer role only.
// Appends a simulated Hamad Port delay, re-runs the engine (via the store -> usePassport), and explains the change
// with the engine's evaluateAlerts() codes, translated in the UI.
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, BrainCircuit, FlaskConical, RotateCcw, ThermometerSun } from 'lucide-react';
import { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Card, FreshnessBadge, Toast } from '../../components/ui';
import { canSimulateHeatSpike, makeHeatSpike, nowFor } from '../../data/demo';
import { evaluateAlerts, predictShelfLife, routeBatch } from '../../engine';
import { useStore } from '../../state/store';
import type { Alert, RouteOption } from '../../types';
import { type PassportData, useFormat, useRangeText } from './usePassport';

export function HeatSpikeDemo({ d }: { d: PassportData }) {
  const { t, i18n } = useTranslation('passport');
  const f = useFormat();
  const range = useRangeText();
  const lang = i18n.language === 'ar' ? 'ar' : 'en';
  const addHeatSpike = useStore((s) => s.addHeatSpike);
  const resetDemo = useStore((s) => s.resetDemo);
  const [alerts, setAlerts] = useState<Alert[] | null>(null);
  const closeToast = useCallback(() => setAlerts(null), []);

  // The batch as it was before the demo, for the before -> after comparison.
  const before = useMemo(() => {
    const now = nowFor(d.baseBatch);
    const shelfLife = predictShelfLife(d.baseBatch.readings, d.product, { at: now });
    const routing = routeBatch(d.baseBatch, { product: d.product, shelfLife, destinations: d.destinations, now });
    return { shelfLife, routing };
  }, [d.baseBatch, d.product, d.destinations]);

  if (!canSimulateHeatSpike(d.baseBatch)) return null;

  const destName = (id: string | number | null | undefined) =>
    d.destinations.find((x) => x.id === id)?.name[lang] ?? t('decision.blocked');
  const optName = (o: RouteOption) => (o.destinationId ? destName(o.destinationId) : t(`decision.${o.decision}`));

  const simulate = () => {
    const spike = makeHeatSpike(d.baseBatch);
    const planned = d.destinations.find((x) => x.id === (d.baseBatch.plannedDestinationId ?? before.routing.recommended.destinationId));
    const found = evaluateAlerts(d.baseBatch, d.product, {
      newReadings: spike.readings,
      plannedDestination: planned,
      destinations: d.destinations,
      now: spike.readings.at(-1)?.t,
    });
    addHeatSpike(d.baseBatch.id, spike);
    setAlerts(found);
  };

  const alertText = (a: Alert) => {
    const p = a.params ?? {};
    switch (a.code) {
      case 'temp_excursion':
        return t('demo.alert.temp_excursion', { max: f.n1(Number(p.maxTempC)), h: f.n1(Number(p.readings) / 4) });
      case 'below_planned_min':
        return t('demo.alert.below_planned_min', { dest: destName(p.destinationId), needed: f.n1(Number(p.needed)), onArrival: f.n1(Math.max(0, Number(p.onArrival))) });
      case 'reroute_suggested':
        return t('demo.alert.reroute_suggested', { dest: destName(p.destinationId) });
      case 'batch_unsafe':
        return t('demo.alert.batch_unsafe');
      default:
        return t('reasons.unknown', { code: a.code });
    }
  };

  const after = d.spiked ? { shelfLife: d.shelfLife, routing: d.routing } : null;

  return (
    <Card className="border-2 border-dashed border-amber/60" data-testid="heat-spike-demo">
      <div className="flex items-start gap-3">
        <FlaskConical size={20} className="mt-0.5 shrink-0 text-amber" aria-hidden />
        <div className="min-w-0 flex-1">
          <h2 className="text-lg font-semibold">{t('demo.title')}</h2>
          <p className="mt-1 text-sm text-ink/70">{t('demo.body', { hours: makeHeatSpike(d.baseBatch).hours, lo: 30, hi: 35, place: t(`places.${d.baseBatch.origin === 'SA' ? 'abu_samra_border' : 'hamad_port'}`) })}</p>
        </div>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_auto_1fr] sm:items-center">
        <Snapshot title={t('demo.before')} label={before.shelfLife.label} days={range(before.shelfLife.p10, before.shelfLife.p90)} dest={optName(before.routing.recommended)} />
        <ArrowRight size={20} className="mx-auto text-ink/40 rtl:rotate-180 max-sm:rotate-90 max-sm:rtl:rotate-90" aria-hidden />
        <AnimatePresence mode="wait">
          {after ? (
            <motion.div key="after" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} transition={{ type: 'spring', stiffness: 300, damping: 20 }}>
              <Snapshot title={t('demo.after')} label={after.shelfLife.label} days={range(after.shelfLife.p10, after.shelfLife.p90)} dest={optName(after.routing.recommended)} highlight />
            </motion.div>
          ) : (
            <motion.p key="pending" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="rounded-xl border border-dashed border-peach px-4 py-6 text-center text-sm text-ink/70">
              {t('demo.pending')}
            </motion.p>
          )}
        </AnimatePresence>
      </div>

      {after?.shelfLife.reasons.filter((r) => r.code.startsWith('ml_')).map((r) => (
        <p key={r.code} className="mt-3 flex items-start gap-2 rounded-xl bg-peach/50 px-3 py-2 text-sm text-ink" data-testid="ai-line">
          <BrainCircuit size={16} className="mt-0.5 shrink-0 text-burgundy" aria-hidden />
          <span>{t(`reasons.${r.code}`, r.params ?? {})}</span>
        </p>
      ))}

      <div className="mt-4 flex flex-wrap gap-2">
        <Button onClick={simulate} disabled={d.spiked} data-testid="simulate-heat-spike">
          <ThermometerSun size={16} aria-hidden /> {d.spiked ? t('demo.done') : t('demo.simulate')}
        </Button>
        <Button variant="secondary" onClick={() => { resetDemo(); setAlerts(null); }} data-testid="reset-demo">
          <RotateCcw size={16} aria-hidden /> {t('demo.reset')}
        </Button>
      </div>
      <p className="mt-2 text-xs text-ink/70">{t('demo.note')}</p>

      <Toast open={!!alerts} onClose={closeToast} title={t('demo.toastTitle', { place: t(`places.${d.baseBatch.origin === 'SA' ? 'abu_samra_border' : 'hamad_port'}`) })}>
        <ul className="list-disc space-y-1 ps-4">
          {(alerts ?? []).map((a, i) => <li key={`${a.code}-${i}`}>{alertText(a)}</li>)}
        </ul>
      </Toast>
    </Card>
  );
}

function Snapshot({ title, label, days, dest, highlight = false }: { title: string; label: 'green' | 'yellow' | 'red'; days: string; dest: string; highlight?: boolean }) {
  const { t } = useTranslation('passport');
  return (
    <div className={`rounded-xl px-4 py-3 ${highlight ? 'bg-coral/10 ring-2 ring-coral' : 'bg-cream'}`}>
      <p className="text-xs font-semibold uppercase tracking-wide text-ink/70">{title}</p>
      <div className="mt-2"><FreshnessBadge label={label} /></div>
      <p className="mt-2 font-heading text-xl font-bold text-burgundy">{days}</p>
      <p className="mt-1 text-sm text-ink/80">{t('demo.sendTo')} <strong>{dest}</strong></p>
    </div>
  );
}
