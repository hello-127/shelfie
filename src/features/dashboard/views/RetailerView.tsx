import { AnimatePresence, motion } from 'framer-motion';
import { RotateCcw, Sparkles, XCircle, CheckCircle2 } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Button, Card, EmptyState, FreshnessBadge, SectionHeader, itemVariants, listVariants } from '../../../components/ui';
import { destinations as baseDestinations } from '../../../data';
import { useStore } from '../../../state/store';
import type { Destination } from '../../../types';
import { optionFor, useBatchRows } from '../data';
import { passportHref, useDashT } from '../format';
import { ShopRequests } from '../components/ShopRequests';

type Field = 'minDaysOnArrival' | 'capacityKg' | 'currentStockKg';
const FIELDS: { key: Field; step: number }[] = [
  { key: 'minDaysOnArrival', step: 0.5 },
  { key: 'capacityKg', step: 50 },
  { key: 'currentStockKg', step: 50 },
];

export function RetailerView() {
  const { t, name, days, kg } = useDashT();
  const { rows, destinations } = useBatchRows();
  const shops = destinations.filter((d) => d.type !== 'rescue');
  const [shopId, setShopId] = useState(shops[0]?.id ?? '');
  const shop = shops.find((s) => s.id === shopId) ?? shops[0];
  const setOverride = useStore((s) => s.setDestinationOverride);
  const overrides = useStore((s) => s.destinationOverrides);
  if (!shop) return <EmptyState title={t('retailer.noShops')} />;

  const base = baseDestinations.find((d) => d.id === shop.id);
  const edited = !!overrides[shop.id] && Object.keys(overrides[shop.id] ?? {}).length > 0;
  const reset = () => base && setOverride(shop.id, { minDaysOnArrival: base.minDaysOnArrival, capacityKg: base.capacityKg, currentStockKg: base.currentStockKg });

  // Every batch the engine evaluated for this shop, recommended first.
  const incoming = rows
    .map((r) => ({ r, option: optionFor(r, shop.id), recommended: r.routing.recommended.destinationId === shop.id && r.routing.recommended.decision !== 'blocked' }))
    .filter((x) => x.option || x.recommended)
    .sort((a, b) => Number(b.recommended) - Number(a.recommended));

  const update = (key: Field, value: string) => {
    const n = Number(value);
    if (value === '' || !Number.isFinite(n) || n < 0) return;
    setOverride(shop.id, { [key]: n } as Partial<Destination>);
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,20rem)_1fr]">
      <Card className="h-fit space-y-4">
        <label className="block text-sm">
          <span className="mb-1 block font-semibold text-burgundy">{t('retailer.pick')}</span>
          <select value={shop.id} onChange={(e) => setShopId(e.target.value)} className="min-h-11 w-full rounded-xl border border-peach bg-white px-3 py-2">
            {shops.map((s) => <option key={s.id} value={s.id}>{name(s.name)}</option>)}
          </select>
        </label>
        <p className="text-xs text-ink/70">{t(`destType.${shop.type}`)} · {t('retailer.travel', { hours: shop.travelHours })}</p>
        <div className="space-y-3">
          {FIELDS.map(({ key, step }) => (
            <label key={key} className="block text-sm">
              <span className="mb-1 block text-ink/80">{t(`retailer.field.${key}`)}</span>
              <input
                type="number" inputMode="decimal" min={0} step={step}
                value={shop[key]}
                onChange={(e) => update(key, e.target.value)}
                className="min-h-11 w-full rounded-xl border border-peach bg-white px-3 py-2 tabular-nums"
              />
            </label>
          ))}
        </div>
        <p className="text-xs text-ink/70">{t('retailer.liveNote')}</p>
        {edited && (
          <Button variant="ghost" onClick={reset} className="min-h-11"><RotateCcw size={16} aria-hidden /> {t('retailer.reset')}</Button>
        )}
      </Card>

      <section>
        <ShopRequests shopId={shop.id} ns="retailer" />
        <SectionHeader title={t('retailer.incoming', { shop: name(shop.name) })} subtitle={t('retailer.incomingSub')} />
        {incoming.length === 0 ? (
          <EmptyState title={t('retailer.none')} />
        ) : (
          <motion.ul variants={listVariants} initial="initial" animate="animate" className="space-y-3">
            <AnimatePresence initial={false}>
              {incoming.map(({ r, option, recommended }) => {
                const accepted = recommended || option?.feasible;
                return (
                  <motion.li key={r.batch.id} layout variants={itemVariants} className="rounded-2xl bg-white p-4 shadow-soft">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <Link to={passportHref(r.batch.id)} className="font-semibold text-burgundy hover:underline">{r.batch.id}</Link>
                      <FreshnessBadge label={r.shelfLife.label} />
                    </div>
                    <p className="mt-1 text-sm text-ink/70">{name(r.product.name)} · {kg(option?.allocatedKg || r.batch.quantityKg)}</p>
                    <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
                      <span className="font-medium">
                        {t('retailer.daysOnArrival', { days: days(option?.daysLeftOnArrival ?? r.routing.recommended.daysLeftOnArrival) })}
                      </span>
                      {recommended ? (
                        <span className="inline-flex items-center gap-1 font-semibold text-fresh-green-ink"><Sparkles size={14} aria-hidden />{t('status.recommended')}</span>
                      ) : accepted ? (
                        <span className="inline-flex items-center gap-1 text-ink/70"><CheckCircle2 size={14} aria-hidden />{t('status.possible')}</span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-fresh-red"><XCircle size={14} aria-hidden />{t('status.rejected')}</span>
                      )}
                    </div>
                  </motion.li>
                );
              })}
            </AnimatePresence>
          </motion.ul>
        )}
      </section>
    </div>
  );
}
