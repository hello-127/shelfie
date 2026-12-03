// Role-specific panels on the passport. Owner: chat 4.
import { AnimatePresence, motion } from 'framer-motion';
import { AlertOctagon, CheckCircle2, Clock, Droplets, Flag, HeartHandshake, PackageX, ShieldAlert, ShieldCheck, Store, Bug, HelpCircle } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Card } from '../../components/ui';
import { useStore } from '../../state/store';
import { type PassportData, useFormat, useRangeText } from './usePassport';

type Action = 'normal' | 'first' | 'hold';

export function warehouseAction(d: PassportData): Action {
  if (!d.shelfLife.safe || d.shelfLife.label === 'red') return 'hold';
  if (d.shelfLife.label === 'yellow') return 'first';
  return 'normal';
}

const actionStyle: Record<Action, { cls: string; Icon: typeof CheckCircle2 }> = {
  normal: { cls: 'bg-fresh-green text-white', Icon: CheckCircle2 },
  first: { cls: 'bg-fresh-yellow text-ink', Icon: Clock },
  hold: { cls: 'bg-fresh-red text-white', Icon: AlertOctagon },
};

const flags = [
  { id: 'crushed', Icon: PackageX },
  { id: 'mould', Icon: Bug },
  { id: 'wet', Icon: Droplets },
  { id: 'other', Icon: HelpCircle },
] as const;

export function WarehousePanel({ d, place }: { d: PassportData; place: string }) {
  const { t } = useTranslation('passport');
  const addScanEvent = useStore((s) => s.addScanEvent);
  const [saved, setSaved] = useState<string | null>(null);
  const action = warehouseAction(d);
  const { cls, Icon } = actionStyle[action];

  const flag = (id: string) => {
    addScanEvent({ batchId: d.batch.id, role: 'warehouse', place, time: new Date().toISOString(), flag: id });
    setSaved(id);
    window.setTimeout(() => setSaved(null), 2200);
  };

  return (
    <Card>
      <motion.div
        initial={{ scale: 0.92, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 300, damping: 20, delay: 0.2 }}
        className={`flex items-center gap-4 rounded-2xl px-5 py-5 ${cls}`}
        data-testid="warehouse-action"
      >
        <Icon size={40} aria-hidden className="shrink-0" />
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide opacity-80">{t('warehouse.actionLabel')}</p>
          <p className="font-heading text-2xl font-bold">{t(`warehouse.${action}`)}</p>
          <p className="text-sm opacity-90">{t(`warehouse.${action}Hint`)}</p>
        </div>
      </motion.div>

      <h3 className="mt-5 flex items-center gap-2 font-semibold"><Flag size={16} className="text-fresh-red" aria-hidden />{t('warehouse.flagTitle')}</h3>
      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {flags.map(({ id, Icon: FI }) => (
          <button
            key={id}
            type="button"
            onClick={() => flag(id)}
            data-testid={`flag-${id}`}
            className="flex min-h-14 items-center justify-center gap-2 rounded-xl bg-cream px-3 py-3 text-sm font-semibold text-burgundy ring-1 ring-peach transition-colors hover:bg-peach"
          >
            <FI size={18} aria-hidden /> {t(`flags.${id}`)}
          </button>
        ))}
      </div>
      <AnimatePresence>
        {saved && (
          <motion.p role="status" initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="mt-3 text-sm font-medium text-fresh-green-ink">
            {t('warehouse.saved', { problem: t(`flags.${saved}`) })}
          </motion.p>
        )}
      </AnimatePresence>
    </Card>
  );
}

export function RetailerPanel({ d }: { d: PassportData }) {
  const { t, i18n } = useTranslation('passport');
  const lang = i18n.language === 'ar' ? 'ar' : 'en';
  const range = useRangeText();
  const shops = d.destinations.filter((x) => x.type !== 'rescue');
  const initial = shops.find((s) => s.id === d.batch.plannedDestinationId)?.id ?? shops[0]?.id ?? '';
  const [shopId, setShopId] = useState(initial);
  const shop = shops.find((s) => s.id === shopId);
  if (!shop) return null;

  const travel = shop.travelHours / 24;
  const lo = d.shelfLife.p10 - travel;
  const mid = d.shelfLife.p50 - travel;
  const useByBlocked = d.product.dateType === 'use_by' && !shop.acceptsUseBy;
  const verdict: 'accept' | 'check' | 'reject' =
    !d.shelfLife.safe || useByBlocked || mid < shop.minDaysOnArrival ? 'reject' : lo >= shop.minDaysOnArrival ? 'accept' : 'check';
  const style = { accept: 'bg-fresh-green text-white', check: 'bg-fresh-yellow text-ink', reject: 'bg-fresh-red text-white' }[verdict];
  const VIcon = { accept: CheckCircle2, check: Clock, reject: AlertOctagon }[verdict];
  const pct = Math.max(0, Math.min(100, (mid / Math.max(shop.minDaysOnArrival * 2, 1)) * 100));
  const minPct = 50;

  return (
    <Card>
      <div className="flex flex-wrap items-center gap-2">
        <Store size={18} className="text-coral-dark" aria-hidden />
        <label htmlFor="shop-select" className="font-semibold">{t('retailer.myShop')}</label>
        <select id="shop-select" value={shopId} onChange={(e) => setShopId(e.target.value)} className="ms-auto rounded-xl border border-peach bg-white px-3 py-1.5 text-sm">
          {shops.map((s) => <option key={s.id} value={s.id}>{s.name[lang]}</option>)}
        </select>
      </div>
      <p className="mt-4 text-sm text-ink/70">{t('retailer.onArrival')}</p>
      <p className="font-heading text-3xl font-bold text-burgundy" data-testid="arrival-days">
        {range(lo, d.shelfLife.p90 - travel)}
      </p>
      <div className="relative mt-3 h-3 rounded-full bg-cream" aria-hidden>
        <motion.div initial={{ width: 0 }} animate={{ width: `${pct}%` }} transition={{ duration: 0.8 }} className={`h-3 rounded-full ${verdict === 'reject' ? 'bg-fresh-red' : verdict === 'check' ? 'bg-fresh-yellow' : 'bg-fresh-green'}`} />
        <span className="absolute -top-1 h-5 w-0.5 bg-burgundy" style={{ insetInlineStart: `${minPct}%` }} />
      </div>
      <p className="mt-1 text-xs text-ink/70">{t('retailer.minimum', { days: shop.minDaysOnArrival, h: shop.travelHours })}</p>
      <div className={`mt-4 flex items-center gap-3 rounded-2xl px-4 py-4 ${style}`} data-testid="retailer-verdict">
        <VIcon size={32} aria-hidden className="shrink-0" />
        <div>
          <p className="font-heading text-xl font-bold">{t(`retailer.${verdict}`)}</p>
          <p className="text-sm opacity-90">{useByBlocked ? t('retailer.useByBlocked') : t(`retailer.${verdict}Hint`)}</p>
        </div>
      </div>
    </Card>
  );
}

export function RescuePanel({ d }: { d: PassportData }) {
  const { t } = useTranslation('passport');
  const f = useFormat();
  const status: 'safe' | 'useBy' | 'unsafe' = !d.shelfLife.safe ? 'unsafe' : d.product.dateType === 'use_by' ? 'useBy' : 'safe';
  const style = { safe: 'bg-fresh-green text-white', useBy: 'bg-fresh-yellow text-ink', unsafe: 'bg-fresh-red text-white' }[status];
  const SIcon = { safe: ShieldCheck, useBy: ShieldAlert, unsafe: ShieldAlert }[status];
  return (
    <Card>
      <h2 className="flex items-center gap-2 text-lg font-semibold"><HeartHandshake size={18} className="text-coral-dark" aria-hidden />{t('rescue.title')}</h2>
      <div className={`mt-3 flex items-center gap-3 rounded-2xl px-4 py-4 ${style}`} data-testid="rescue-status">
        <SIcon size={32} aria-hidden className="shrink-0" />
        <div>
          <p className="font-heading text-xl font-bold">{t(`rescue.${status}`)}</p>
          <p className="text-sm opacity-90">{t(`rescue.${status}Hint`)}</p>
        </div>
      </div>
      <dl className="mt-4 grid grid-cols-2 gap-2">
        <div className="rounded-xl bg-cream px-3 py-2.5">
          <dt className="text-xs text-ink/70">{t('rescue.quantity')}</dt>
          <dd className="font-heading text-xl font-bold text-burgundy">{t('units.kg', { n: f.n0(d.batch.quantityKg) })}</dd>
        </div>
        <div className="rounded-xl bg-cream px-3 py-2.5">
          <dt className="text-xs text-ink/70">{t('rescue.pallets')}</dt>
          <dd className="font-heading text-xl font-bold text-burgundy">{f.n0(d.batch.pallets)}</dd>
        </div>
      </dl>
    </Card>
  );
}
