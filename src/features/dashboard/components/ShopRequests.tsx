// Requests a distributor sent to one shop or rescue partner (chat 6). The shop accepts or declines each one;
// a decline makes the engine re-plan that batch without this shop, and the distributor sees it in the drawer.
import { motion } from 'framer-motion';
import { CheckCircle2, Clock, Inbox, XCircle } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button, EmptyState, FreshnessBadge, SectionHeader, itemVariants, listVariants } from '../../../components/ui';
import { useStore } from '../../../state/store';
import { optionFor, useBatchRows } from '../data';
import { passportHref, useDashT } from '../format';

export function ShopRequests({ shopId, ns }: { shopId: string; ns: 'retailer' | 'rescue' }) {
  const { t, name, kg, days, dateTime } = useDashT();
  const { rows } = useBatchRows();
  const approvals = useStore((s) => s.approvals);
  const respond = useStore((s) => s.respondToPart);

  const requests = rows.flatMap((r) =>
    (approvals[r.batch.id]?.parts ?? []).filter((p) => p.destinationId === shopId).map((p) => ({ r, p })),
  );
  // Waiting first, then newest answers.
  requests.sort((a, b) => Number(b.p.status === 'pending') - Number(a.p.status === 'pending') || (b.p.respondedAt ?? '').localeCompare(a.p.respondedAt ?? ''));

  return (
    <section className="mb-8">
      <SectionHeader title={t(`${ns}.requests`)} subtitle={t(`${ns}.requestsSub`)} />
      {requests.length === 0 ? (
        <EmptyState icon={<Inbox size={32} />} title={t('requests.none')} body={t('requests.noneBody')} />
      ) : (
        <motion.ul variants={listVariants} initial="initial" animate="animate" className="grid gap-3 md:grid-cols-2">
          {requests.map(({ r, p }) => {
            const o = optionFor(r, shopId);
            return (
              <motion.li key={`${r.batch.id}-${p.sentAt}`} variants={itemVariants} className="rounded-2xl bg-white p-4 shadow-soft" data-testid="shop-request">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Link to={passportHref(r.batch.id)} className="font-semibold text-burgundy hover:underline">{name(r.product.name)} · {r.batch.id}</Link>
                  <FreshnessBadge label={r.shelfLife.label} />
                </div>
                <p className="mt-1 text-sm">
                  <strong className="tabular-nums">{kg(p.kg)}</strong> · {t(`decision.${p.decision}`)}
                  {o && <> · {t('drawer.onArrival', { days: days(o.daysLeftOnArrival) })}</>}
                </p>
                <p className="mt-1 text-xs text-ink/70">{t('requests.sent', { time: dateTime(p.sentAt) })}</p>
                {p.status === 'pending' ? (
                  <div className="mt-3 flex gap-2">
                    <Button className="min-h-11 flex-1" onClick={() => respond(r.batch.id, shopId, 'accepted')}>
                      <CheckCircle2 size={16} aria-hidden /> {t('requests.accept')}
                    </Button>
                    <Button variant="secondary" className="min-h-11 flex-1" onClick={() => respond(r.batch.id, shopId, 'declined')}>
                      <XCircle size={16} aria-hidden /> {t('requests.decline')}
                    </Button>
                  </div>
                ) : (
                  <p className={`mt-3 inline-flex items-center gap-1.5 text-sm font-semibold ${p.status === 'accepted' ? 'text-fresh-green-ink' : 'text-ink/70'}`}>
                    {p.status === 'accepted' ? <CheckCircle2 size={16} aria-hidden /> : <XCircle size={16} aria-hidden />}
                    {t(`requests.${p.status}`)}
                  </p>
                )}
              </motion.li>
            );
          })}
        </motion.ul>
      )}
      <p className="mt-2 inline-flex items-center gap-1 text-xs text-ink/70"><Clock size={12} aria-hidden />{t('requests.note')}</p>
    </section>
  );
}
