import { motion } from 'framer-motion';
import { CheckCircle2, Clock, HeartHandshake, ShieldCheck, XCircle } from 'lucide-react';
import { useState } from 'react';
import { Button, EmptyState, SectionHeader, itemVariants, listVariants } from '../../../components/ui';
import { useStore } from '../../../state/store';
import { NOW, useBatchRows } from '../data';
import { useDashT } from '../format';

const H = 36e5;

export function RescueView() {
  const { t, name, kg, dateTime, time, days } = useDashT();
  const { rows, destinations } = useBatchRows();
  const partners = destinations.filter((d) => d.type === 'rescue');
  const [partnerId, setPartnerId] = useState(partners[0]?.id ?? '');
  const responses = useStore((s) => s.donationResponses);
  const respond = useStore((s) => s.addDonationResponse);

  // Offered = safe batches the engine routes (or could route) to rescue for this partner.
  const offers = rows.flatMap((r) => {
    if (!r.shelfLife.safe) return [];
    const option = r.options.find((o) => o.decision === 'rescue' && o.feasible && (o.destinationId === partnerId || o.destinationId === null));
    if (!option) return [];
    const dest = destinations.find((d) => d.id === partnerId);
    const start = new Date(NOW).getTime() + H;
    const hoursLeft = Math.max(2, Math.min(12, r.shelfLife.p10 * 24 * 0.5 - (dest?.travelHours ?? 0)));
    return [{ r, option, from: new Date(start).toISOString(), to: new Date(start + hoursLeft * H).toISOString() }];
  });
  const latest = (batchId: string) => [...responses].reverse().find((x) => x.batchId === batchId && x.partnerId === partnerId);

  return (
    <>
      {partners.length > 1 && (
        <select value={partnerId} onChange={(e) => setPartnerId(e.target.value)} className="mb-4 min-h-11 rounded-xl border border-peach bg-white px-3 py-2 text-sm" aria-label={t('rescue.partner')}>
          {partners.map((p) => <option key={p.id} value={p.id}>{name(p.name)}</option>)}
        </select>
      )}
      <SectionHeader title={t('rescue.title')} subtitle={t('rescue.subtitle')} />
      {offers.length === 0 ? (
        <EmptyState icon={<HeartHandshake size={36} />} title={t('rescue.none')} body={t('rescue.noneBody')} />
      ) : (
        <motion.ul variants={listVariants} initial="initial" animate="animate" className="grid gap-4 md:grid-cols-2">
          {offers.map(({ r, option, from, to }) => {
            const resp = latest(r.batch.id);
            return (
              <motion.li key={r.batch.id} variants={itemVariants} className="rounded-2xl bg-white p-5 shadow-soft">
                <p className="text-lg font-bold text-burgundy">{name(r.product.name)}</p>
                <p className="text-sm text-ink/70">{r.batch.id}</p>
                <dl className="mt-3 space-y-2 text-sm">
                  <div className="flex justify-between gap-2"><dt className="text-ink/70">{t('rescue.qty')}</dt><dd className="font-semibold tabular-nums">{kg(option.allocatedKg || r.batch.quantityKg)}</dd></div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-ink/70">{t('rescue.safety')}</dt>
                    <dd className="inline-flex items-center gap-1 font-semibold text-fresh-green-ink"><ShieldCheck size={15} aria-hidden />{t('rescue.safe')}</dd>
                  </div>
                  <div className="flex justify-between gap-2"><dt className="text-ink/70">{t('rescue.daysLeft')}</dt><dd>{days(option.daysLeftOnArrival)}</dd></div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-ink/70">{t('rescue.pickup')}</dt>
                    <dd className="inline-flex items-center gap-1"><Clock size={14} aria-hidden />{dateTime(from)} – {time(to)}</dd>
                  </div>
                </dl>
                <p className="mt-2 text-xs text-ink/70">{t('rescue.whyNotSellable')}</p>
                {resp ? (
                  <p className={`mt-4 inline-flex items-center gap-1.5 text-sm font-semibold ${resp.response === 'accepted' ? 'text-fresh-green-ink' : 'text-ink/70'}`}>
                    {resp.response === 'accepted' ? <CheckCircle2 size={16} aria-hidden /> : <XCircle size={16} aria-hidden />}
                    {t(`rescue.${resp.response}`)}
                  </p>
                ) : (
                  <div className="mt-4 flex gap-2">
                    <Button className="min-h-11 flex-1" onClick={() => respond({ batchId: r.batch.id, partnerId, response: 'accepted', t: new Date().toISOString() })}>{t('rescue.accept')}</Button>
                    <Button variant="secondary" className="min-h-11 flex-1" onClick={() => respond({ batchId: r.batch.id, partnerId, response: 'declined', t: new Date().toISOString() })}>{t('rescue.decline')}</Button>
                  </div>
                )}
              </motion.li>
            );
          })}
        </motion.ul>
      )}
    </>
  );
}
