import { motion } from 'framer-motion';
import { AlertTriangle, CheckCircle2, Clock, ScanLine } from 'lucide-react';
import { Link } from 'react-router-dom';
import { EmptyState, SectionHeader, itemVariants, listVariants } from '../../../components/ui';
import type { FreshnessLabel } from '../../../types';
import { useBatchRows } from '../data';
import { passportHref, useDashT } from '../format';

const big: Record<FreshnessLabel, { cls: string; Icon: typeof CheckCircle2 }> = {
  green: { cls: 'bg-fresh-green text-white', Icon: CheckCircle2 },
  yellow: { cls: 'bg-fresh-yellow text-ink', Icon: Clock },
  red: { cls: 'bg-fresh-red text-white', Icon: AlertTriangle },
};

export function WarehouseView() {
  const { t, name, kg, time, days } = useDashT();
  const { rows } = useBatchRows();
  // Arrivals = batches that reached (or are at) the warehouse, newest arrival first.
  const arrivals = rows
    .filter((r) => r.batch.stage === 'warehouse')
    .map((r) => ({ r, at: r.batch.events.find((e) => e.type === 'arrived_warehouse')?.t ?? r.batch.packedAt }))
    .sort((a, b) => b.at.localeCompare(a.at));

  return (
    <>
      <motion.div variants={itemVariants}>
        <Link
          to="/scan"
          className="mb-8 flex min-h-24 items-center justify-center gap-3 rounded-2xl bg-coral px-6 py-6 text-2xl font-bold text-white shadow-soft transition-colors hover:bg-coral-dark"
        >
          <ScanLine size={32} aria-hidden /> {t('warehouse.scan')}
        </Link>
      </motion.div>

      <SectionHeader title={t('warehouse.arrivals')} subtitle={t('warehouse.arrivalsSub')} />
      {arrivals.length === 0 ? (
        <EmptyState title={t('warehouse.none')} />
      ) : (
        <motion.ul variants={listVariants} initial="initial" animate="animate" className="space-y-4">
          {arrivals.map(({ r, at }) => {
            const lbl: FreshnessLabel = r.shelfLife.safe ? r.shelfLife.label : 'red';
            const { cls, Icon } = big[lbl];
            return (
              <motion.li key={r.batch.id} variants={itemVariants} className="overflow-hidden rounded-2xl bg-white shadow-soft">
                <Link to={passportHref(r.batch.id)} className="flex flex-col sm:flex-row">
                  <div className={`flex items-center gap-3 px-5 py-4 sm:w-56 ${cls}`}>
                    <Icon size={34} aria-hidden />
                    <span className="text-2xl font-bold">{t(`warehouse.label.${lbl}`)}</span>
                  </div>
                  <div className="flex-1 px-5 py-4">
                    <p className="text-xl font-bold text-burgundy">{t(`warehouse.action.${lbl}`)}</p>
                    <p className="mt-1 text-base">{name(r.product.name)} · {kg(r.batch.quantityKg)} · {t('warehouse.pallets', { n: r.batch.pallets })}</p>
                    <p className="mt-1 text-sm text-ink/70">
                      {r.batch.id} · {t('warehouse.arrivedAt', { time: time(at) })} · {t('warehouse.daysLeft', { days: days(r.shelfLife.p50) })}
                    </p>
                  </div>
                </Link>
              </motion.li>
            );
          })}
        </motion.ul>
      )}
    </>
  );
}
