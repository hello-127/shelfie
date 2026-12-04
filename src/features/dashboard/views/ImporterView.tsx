import { motion } from 'framer-motion';
import { AlertTriangle, ChevronRight, Droplets, Layers, Scale, Star, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Card, FreshnessBadge, SectionHeader, StatTile, EmptyState, Tabs, itemVariants, listVariants } from '../../../components/ui';
import { useStore } from '../../../state/store';
import type { BatchStage, FreshnessLabel } from '../../../types';
import { BatchDrawer } from '../components/BatchDrawer';
import { SupplierOrders } from '../components/SupplierOrders';
import { ApprovalNote, ConnectivityChip } from '../components/Chips';
import { decisionStage, useBatchRows, useImpactItems, type BatchRow, type DecisionStage } from '../data';
import { passportHref, useDashT } from '../format';

const LABELS: FreshnessLabel[] = ['green', 'yellow', 'red'];
const STAGES: BatchStage[] = ['in_transit', 'at_port', 'warehouse', 'dispatched'];

export function ImporterView() {
  const { t, name, kg, daysRange } = useDashT();
  const { rows, destinations } = useBatchRows();
  const { total } = useImpactItems();
  const [product, setProduct] = useState('');
  const [label, setLabel] = useState('');
  const [stage, setStage] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);
  // Batches are never removed: they move between tabs as shops answer (a decline sends one back to "To decide").
  const [tab, setTab] = useState<DecisionStage>('todo');
  const approvals = useStore((s) => s.approvals);
  const stageOf = (r: BatchRow) => decisionStage(approvals[r.batch.id], r);
  // "Add to analysis" on the passport puts a batch on this watchlist.
  const watchlist = useStore((s) => s.watchlist);
  const toggleWatch = useStore((s) => s.toggleWatch);
  const watched = rows.filter((r) => watchlist.includes(r.batch.id));

  const productOptions = useMemo(() => [...new Map(rows.map((r) => [r.product.id, r.product])).values()], [rows]);
  const counts = { todo: 0, waiting: 0, done: 0 } as Record<DecisionStage, number>;
  for (const r of rows) counts[stageOf(r)]++;
  const filtered = rows.filter(
    (r) => stageOf(r) === tab && (!product || r.product.id === product) && (!label || r.shelfLife.label === label) && (!stage || r.batch.stage === stage),
  );
  const atRisk = rows.filter((r) => r.shelfLife.label !== 'green').length;
  const open = rows.find((r) => r.batch.id === openId) ?? null;

  const destName = (r: BatchRow) => {
    const rec = r.routing.recommended;
    if (rec.decision === 'blocked') return t('decision.blocked');
    const d = destinations.find((x) => x.id === rec.destinationId);
    return d ? name(d.name) : t(`decision.${rec.decision}`);
  };

  const select = 'min-h-11 rounded-xl border border-peach bg-white px-3 py-2 text-sm';

  return (
    <>
      <div className="mb-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatTile label={t('kpi.active')} value={rows.length} icon={<Layers size={16} aria-hidden />} />
        <StatTile label={t('kpi.atRisk')} value={atRisk} icon={<AlertTriangle size={16} aria-hidden />} />
        <StatTile label={t('kpi.kgSaved')} value={total.kgSaved} unit={t('unit.kgShort')} icon={<Scale size={16} aria-hidden />} />
        <StatTile label={t('kpi.water')} value={total.waterSavedL} unit={t('unit.litres')} icon={<Droplets size={16} aria-hidden />} />
      </div>

      {watched.length > 0 && (
        <section className="mb-8" data-testid="watchlist">
          <SectionHeader title={t('watch.title')} subtitle={t('watch.subtitle')} />
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {watched.map((r) => (
              <li key={r.batch.id} className="flex items-start gap-2 rounded-2xl bg-white p-4 shadow-soft ring-1 ring-amber/40">
                <Star size={16} className="mt-1 shrink-0 fill-amber text-amber" aria-hidden />
                <button onClick={() => setOpenId(r.batch.id)} className="min-w-0 flex-1 text-start">
                  <span className="block font-semibold text-burgundy">{r.batch.id} · {name(r.product.name)}</span>
                  <span className="mt-1 flex flex-wrap items-center gap-2 text-sm"><FreshnessBadge label={r.shelfLife.label} />{daysRange(r.shelfLife)}</span>
                  <span className="mt-1 block text-sm text-ink/70">{t('col.destination')}: {destName(r)}</span>
                </button>
                <button onClick={() => toggleWatch(r.batch.id)} aria-label={t('watch.remove', { id: r.batch.id })} className="rounded-lg p-1 text-ink/70 hover:bg-peach/60">
                  <X size={16} aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <SupplierOrders />

      <SectionHeader title={t('fefo.title')} subtitle={t('fefo.subtitle')} />
      <div className="mb-3">
        <Tabs
          items={(['todo', 'waiting', 'done'] as const).map((k) => ({ key: k, label: `${t(`flow.${k}`)} (${counts[k]})` }))}
          value={tab}
          onChange={setTab}
        />
        <p className="mt-1 text-xs text-ink/70">{t(`flow.${tab}Hint`)}</p>
      </div>
      <div className="mb-4 flex flex-wrap gap-2">
        <select aria-label={t('filter.product')} value={product} onChange={(e) => setProduct(e.target.value)} className={select}>
          <option value="">{t('filter.allProducts')}</option>
          {productOptions.map((p) => <option key={p.id} value={p.id}>{name(p.name)}</option>)}
        </select>
        <select aria-label={t('filter.label')} value={label} onChange={(e) => setLabel(e.target.value)} className={select}>
          <option value="">{t('filter.allLabels')}</option>
          {LABELS.map((l) => <option key={l} value={l}>{t(`common:freshness.${l}`)}</option>)}
        </select>
        <select aria-label={t('filter.stage')} value={stage} onChange={(e) => setStage(e.target.value)} className={select}>
          <option value="">{t('filter.allStages')}</option>
          {STAGES.map((s) => <option key={s} value={s}>{t(`stage.${s}`)}</option>)}
        </select>
      </div>

      {filtered.length === 0 ? (
        <EmptyState title={t(`flow.${tab}Empty`)} />
      ) : (
        <>
          {/* Desktop table */}
          <Card className="hidden overflow-x-auto p-0 lg:block">
            <table className="w-full text-start text-sm">
              <thead className="border-b border-peach text-xs uppercase tracking-wide text-ink/70">
                <tr>
                  {['batch', 'product', 'qty', 'freshness', 'daysLeft', 'stage', 'connectivity', 'destination'].map((c) => (
                    <th key={c} scope="col" className="px-4 py-3 text-start font-semibold">{t(`col.${c}`)}</th>
                  ))}
                  <th className="px-2" />
                </tr>
              </thead>
              <motion.tbody variants={listVariants} initial="initial" animate="animate">
                {filtered.map((r) => (
                  <motion.tr
                    key={r.batch.id}
                    variants={itemVariants}
                    onClick={() => setOpenId(r.batch.id)}
                    className="cursor-pointer border-b border-peach/50 last:border-0 hover:bg-cream"
                  >
                    <td className="whitespace-nowrap px-4 py-3 font-semibold text-burgundy">
                      <button onClick={(e) => { e.stopPropagation(); setOpenId(r.batch.id); }} className="inline-flex items-center gap-1 hover:underline">
                        {watchlist.includes(r.batch.id) && <Star size={13} className="fill-amber text-amber" aria-label={t('watch.title')} />}{r.batch.id}
                      </button>
                    </td>
                    <td className="px-4 py-3">{name(r.product.name)}</td>
                    <td className="whitespace-nowrap px-4 py-3 tabular-nums">{kg(r.batch.quantityKg)}</td>
                    <td className="px-4 py-3"><FreshnessBadge label={r.shelfLife.label} /></td>
                    <td className="px-4 py-3">{daysRange(r.shelfLife)}</td>
                    <td className="px-4 py-3">{t(`stage.${r.batch.stage}`)}</td>
                    <td className="px-4 py-3"><ConnectivityChip value={r.batch.connectivity} /></td>
                    <td className="px-4 py-3">
                      <div>{destName(r)}</div>
                      <ApprovalNote batchId={r.batch.id} />
                    </td>
                    <td className="px-2 py-3">
                      <Link to={passportHref(r.batch.id)} onClick={(e) => e.stopPropagation()} className="text-xs font-semibold text-coral-dark hover:underline">
                        {t('passportShort')}
                      </Link>
                    </td>
                  </motion.tr>
                ))}
              </motion.tbody>
            </table>
          </Card>

          {/* Mobile cards */}
          <motion.ul variants={listVariants} initial="initial" animate="animate" className="grid gap-3 sm:grid-cols-2 lg:hidden">
            {filtered.map((r) => (
              <motion.li key={r.batch.id} variants={itemVariants}>
                <button onClick={() => setOpenId(r.batch.id)} className="w-full rounded-2xl bg-white p-4 text-start shadow-soft">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold text-burgundy">{r.batch.id}</p>
                      <p className="text-sm text-ink/70">{name(r.product.name)} · {kg(r.batch.quantityKg)}</p>
                    </div>
                    <FreshnessBadge label={r.shelfLife.label} />
                  </div>
                  <p className="mt-2 text-sm font-medium">{daysRange(r.shelfLife)}</p>
                  <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink/70">
                    <span>{t(`stage.${r.batch.stage}`)}</span>
                    <ConnectivityChip value={r.batch.connectivity} />
                  </div>
                  <div className="mt-3 flex items-center justify-between gap-2 border-t border-peach/60 pt-3 text-sm">
                    <span><span className="text-ink/70">{t('col.destination')}: </span>{destName(r)}</span>
                    <ChevronRight size={18} className="text-ink/40 rtl:rotate-180" aria-hidden />
                  </div>
                  <ApprovalNote batchId={r.batch.id} />
                </button>
              </motion.li>
            ))}
          </motion.ul>
        </>
      )}

      <BatchDrawer row={open} destinations={destinations} onClose={() => setOpenId(null)} />
    </>
  );
}
