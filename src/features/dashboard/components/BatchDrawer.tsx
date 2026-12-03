import { motion } from 'framer-motion';
import { Ban, BadgePercent, CheckCircle2, CircleDashed, ExternalLink, Sparkles, XCircle } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Badge, Button, Drawer, FreshnessBadge, buttonClass, listVariants, itemVariants } from '../../../components/ui';
import { useStore } from '../../../state/store';
import type { Destination, RouteOption } from '../../../types';
import { decisionForType, optionFor, type BatchRow } from '../data';
import { passportHref, useDashT } from '../format';
import { ApprovalNote, ConnectivityChip } from './Chips';
import { TempChart } from './TempChart';

type Status = 'recommended' | 'possible' | 'rejected' | 'notEvaluated';
const statusStyle: Record<Status, { cls: string; Icon: typeof CheckCircle2 }> = {
  recommended: { cls: 'text-fresh-green-ink', Icon: Sparkles },
  possible: { cls: 'text-ink/70', Icon: CheckCircle2 },
  rejected: { cls: 'text-fresh-red', Icon: XCircle },
  notEvaluated: { cls: 'text-ink/70', Icon: CircleDashed },
};
const SPLIT_COLORS = ['#E4572E', '#8E3A5C', '#1F7FA3', '#F29E4C'];

export function BatchDrawer({ row, destinations, onClose }: { row: BatchRow | null; destinations: Destination[]; onClose: () => void }) {
  const { name } = useDashT();
  return (
    <Drawer open={!!row} onClose={onClose} title={row ? `${row.batch.id} · ${name(row.product.name)}` : ''}>
      {row && <DrawerBody key={row.batch.id} row={row} destinations={destinations} onDone={onClose} />}
    </Drawer>
  );
}

function DrawerBody({ row, destinations, onDone }: { row: BatchRow; destinations: Destination[]; onDone: () => void }) {
  const { t, name, kg, days, daysRange, reason, num } = useDashT();
  const role = useStore((s) => s.role);
  const approve = useStore((s) => s.approve);
  const clearApproval = useStore((s) => s.clearApproval);
  const approval = useStore((s) => s.approvals[row.batch.id]);
  const [choosing, setChoosing] = useState(false);
  const [choice, setChoice] = useState<string>('');

  const rec = row.routing.recommended;
  const recDest = destinations.find((d) => d.id === rec.destinationId);
  const blocked = rec.decision === 'blocked' || !row.shelfLife.safe;
  const discount = [rec, ...row.routing.alternatives].find((o) => o.decision === 'discount' && o.feasible && o.priceFactor != null);
  const split = row.options.filter((o) => o.feasible && o.allocatedKg > 0);
  const allocated = split.reduce((a, o) => a + o.allocatedKg, 0);
  const unallocated = Math.max(0, row.batch.quantityKg - allocated);

  const statusOf = (d: Destination): { status: Status; option?: RouteOption } => {
    const option = optionFor(row, d.id);
    if (rec.destinationId === d.id && rec.decision !== 'blocked') return { status: 'recommended', option };
    if (!option) return { status: 'notEvaluated' };
    return { status: option.feasible ? 'possible' : 'rejected', option };
  };

  const save = (destId: string | null) => {
    const option = destId === rec.destinationId ? rec : optionFor(row, destId);
    const dest = destinations.find((d) => d.id === destId);
    approve(row.batch.id, {
      destinationId: destId,
      decision: option?.decision ?? decisionForType(dest?.type),
      approvedAt: new Date().toISOString(),
      role,
    });
    onDone();
  };
  const chosenOption = choice ? optionFor(row, choice) : undefined;

  return (
    <motion.div variants={listVariants} initial="initial" animate="animate" className="space-y-5">
      <motion.div variants={itemVariants} className="flex flex-wrap items-center gap-2">
        <FreshnessBadge label={row.shelfLife.label} />
        <span className="text-sm font-medium">{daysRange(row.shelfLife)}</span>
        <ConnectivityChip value={row.batch.connectivity} />
      </motion.div>

      <motion.div variants={itemVariants} className="rounded-2xl bg-white p-4 shadow-soft">
        <TempChart batch={row.batch} product={row.product} />
      </motion.div>

      {/* Recommendation */}
      <motion.section variants={itemVariants} className="rounded-2xl bg-white p-4 shadow-soft">
        <p className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-peach/60 px-2.5 py-0.5 text-xs font-semibold text-burgundy">
          <Sparkles size={13} aria-hidden /> {t('drawer.aiNote')}
        </p>
        <h4 className="text-lg font-bold">
          {blocked ? (
            <span className="inline-flex items-center gap-2 text-fresh-red"><Ban size={18} aria-hidden />{t('decision.blocked')}</span>
          ) : (
            t('drawer.recommendTo', { dest: recDest ? name(recDest.name) : t(`decision.${rec.decision}`) })
          )}
        </h4>
        {!blocked && (
          <p className="mt-1 text-sm text-ink/70">
            {t(`decision.${rec.decision}`)} · {t('drawer.onArrival', { days: days(rec.daysLeftOnArrival) })}
          </p>
        )}
        <ul className="mt-3 list-disc space-y-1 ps-5 text-sm">
          {[...new Set([...row.routing.reasons, ...rec.reasons, ...row.shelfLife.reasons].map(reason))].map((text) => <li key={text}>{text}</li>)}
        </ul>
        {discount?.priceFactor != null && (
          <p className="mt-3 flex items-center gap-2 rounded-xl bg-amber/15 px-3 py-2 text-sm">
            <BadgePercent size={16} className="text-amber" aria-hidden />
            {t('drawer.discountPrice', { pct: num(discount.priceFactor * 100), off: num((1 - discount.priceFactor) * 100) })}
          </p>
        )}
      </motion.section>

      {/* Allocation split */}
      <motion.section variants={itemVariants}>
        <h4 className="mb-2 text-sm font-semibold">{t('drawer.split', { total: kg(row.batch.quantityKg) })}</h4>
        <div className="flex h-4 w-full gap-0.5 overflow-hidden rounded-full bg-peach/40" role="img" aria-label={t('drawer.split', { total: kg(row.batch.quantityKg) })}>
          {split.map((o, i) => (
            <motion.div
              key={`${o.destinationId}-${o.decision}`}
              initial={{ width: 0 }}
              animate={{ width: `${(o.allocatedKg / Math.max(row.batch.quantityKg, allocated)) * 100}%` }}
              transition={{ duration: 0.6, delay: 0.15 + i * 0.08 }}
              style={{ background: SPLIT_COLORS[i % SPLIT_COLORS.length] }}
            />
          ))}
        </div>
        <ul className="mt-2 space-y-1 text-sm">
          {split.map((o, i) => {
            const d = destinations.find((x) => x.id === o.destinationId);
            return (
              <li key={`${o.destinationId}-${o.decision}`} className="flex items-center gap-2">
                <span className="size-2.5 rounded-sm" style={{ background: SPLIT_COLORS[i % SPLIT_COLORS.length] }} aria-hidden />
                <span className="flex-1">{d ? name(d.name) : t(`decision.${o.decision}`)}</span>
                <span className="tabular-nums text-ink/70">{kg(o.allocatedKg)}</span>
              </li>
            );
          })}
          {unallocated > 0 && (
            <li className="flex items-center gap-2 text-ink/70">
              <span className="size-2.5 rounded-sm bg-peach" aria-hidden />
              <span className="flex-1">{t('drawer.unallocated')}</span>
              <span className="tabular-nums">{kg(unallocated)}</span>
            </li>
          )}
        </ul>
      </motion.section>

      {/* All destinations compared */}
      <motion.section variants={itemVariants}>
        <h4 className="mb-2 text-sm font-semibold">{t('drawer.compare')}</h4>
        <ul className="divide-y divide-peach/70 rounded-2xl bg-white shadow-soft">
          {destinations.map((d) => {
            const { status, option } = statusOf(d);
            const { cls, Icon } = statusStyle[status];
            return (
              <li key={d.id} className="p-3 text-sm">
                <div className="flex items-center gap-2">
                  <Icon size={16} className={cls} aria-hidden />
                  <span className="flex-1 font-medium">{name(d.name)}</span>
                  <span className={`text-xs font-semibold ${cls}`}>{t(`status.${status}`)}</span>
                </div>
                {option && (
                  <p className="mt-1 ps-6 text-xs text-ink/70">
                    {t('drawer.optionLine', { days: days(option.daysLeftOnArrival), min: days(d.minDaysOnArrival), hours: num(d.travelHours, 1) })}
                    {option.reasons.length > 0 && ` · ${option.reasons.map(reason).join(' · ')}`}
                  </p>
                )}
              </li>
            );
          })}
        </ul>
      </motion.section>

      {/* Human decision */}
      <motion.section variants={itemVariants} className="space-y-3 rounded-2xl bg-white p-4 shadow-soft">
        <p className="text-sm font-semibold text-burgundy">{t('drawer.youDecide')}</p>
        <ApprovalNote batchId={row.batch.id} />
        {!choosing ? (
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => save(blocked ? null : rec.destinationId)} className="min-h-11">
              <CheckCircle2 size={16} aria-hidden /> {blocked ? t('drawer.confirmHold') : t('drawer.approve')}
            </Button>
            <Button variant="secondary" onClick={() => setChoosing(true)} className="min-h-11">{t('drawer.chooseAnother')}</Button>
            {approval && <Button variant="ghost" onClick={() => clearApproval(row.batch.id)} className="min-h-11">{t('drawer.undo')}</Button>}
          </div>
        ) : (
          <div className="space-y-2">
            <label className="block text-sm">
              <span className="mb-1 block text-ink/70">{t('drawer.pickDestination')}</span>
              <select value={choice} onChange={(e) => setChoice(e.target.value)} className="w-full rounded-xl border border-peach bg-white px-3 py-2">
                <option value="">—</option>
                {destinations.map((d) => (
                  <option key={d.id} value={d.id}>{name(d.name)} · {t(`status.${statusOf(d).status}`)}</option>
                ))}
              </select>
            </label>
            {chosenOption && !chosenOption.feasible && <p className="text-xs text-fresh-red">{t('drawer.overrideWarn')}</p>}
            <div className="flex gap-2">
              <Button disabled={!choice} onClick={() => save(choice)} className="min-h-11">{t('drawer.saveChoice')}</Button>
              <Button variant="ghost" onClick={() => setChoosing(false)} className="min-h-11">{t('drawer.cancel')}</Button>
            </div>
          </div>
        )}
      </motion.section>

      <motion.div variants={itemVariants} className="flex flex-wrap items-center gap-2 pb-4">
        <Link to={passportHref(row.batch.id)} className={buttonClass('ghost')}>
          <ExternalLink size={16} aria-hidden /> {t('openPassport')}
        </Link>
        <Badge>{t(`stage.${row.batch.stage}`)}</Badge>
      </motion.div>
    </motion.div>
  );
}
