// Supplier (farm / packer abroad): sees its products and the orders distributors sent. Accepting and shipping an
// order creates the batch and its Shelfie Passport QR, to print and stick on the pallet before it leaves.
import { CheckCircle2, ExternalLink, Inbox, PackageCheck, Printer, Radio, XCircle } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Button, Card, EmptyState, SectionHeader, buttonClass } from '../../../components/ui';
import { batches, getProduct } from '../../../data';
import { batchIdFor, getSupplier, makeShippedBatch, suppliers } from '../../../data/suppliers';
import { useStore } from '../../../state/store';
import { Sticker } from '../../stickers/StickersPage';
import { orderStatusStyle } from '../components/SupplierOrders';
import { passportHref, useDashT } from '../format';

export function SupplierView() {
  const { t, name, kg, dateTime, lang } = useDashT();
  const [supplierId, setSupplierId] = useState(suppliers[0]?.id ?? '');
  const supplier = getSupplier(supplierId) ?? suppliers[0];
  const orders = useStore((s) => s.supplyOrders);
  const shipped = useStore((s) => s.shippedBatches);
  const respond = useStore((s) => s.respondToOrder);
  const shipOrder = useStore((s) => s.shipOrder);
  if (!supplier) return null;

  let country = supplier.origin;
  try { country = new Intl.DisplayNames([lang], { type: 'region' }).of(supplier.origin) ?? country; } catch { /* old browser */ }

  const mine = orders.filter((o) => o.supplierId === supplier.id);
  // Waiting first, then being packed, then answered; newest first inside each group.
  const rank = { pending: 0, accepted: 1, shipped: 2, declined: 3 } as const;
  const list = [...mine].reverse().sort((a, b) => rank[a.status] - rank[b.status]);
  const nextNumber = batches.length + shipped.length + 1;

  const ship = (orderId: string) => {
    const o = mine.find((x) => x.id === orderId);
    const product = o && getProduct(o.productId);
    if (!o || !product) return;
    shipOrder(o.id, makeShippedBatch(o, supplier, product, nextNumber));
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,20rem)_1fr]">
      <Card className="h-fit space-y-4">
        <label className="block text-sm">
          <span className="mb-1 block font-semibold text-burgundy">{t('supplier.pick')}</span>
          <select value={supplier.id} onChange={(e) => setSupplierId(e.target.value)} className="min-h-11 w-full rounded-xl border border-peach bg-white px-3 py-2" data-testid="supplier-switch">
            {suppliers.map((s) => <option key={s.id} value={s.id}>{name(s.name)}</option>)}
          </select>
        </label>
        <p className="text-xs text-ink/70">{t('supplier.origin', { country })}</p>
        <div>
          <p className="mb-2 text-sm font-semibold text-burgundy">{t('supplier.products')}</p>
          <ul className="space-y-2">
            {supplier.products.map((p) => (
              <li key={p.productId} className="flex items-center justify-between rounded-xl bg-cream px-3 py-2 text-sm">
                <span className="font-medium">{name(getProduct(p.productId)?.name)}</span>
                <span className="text-xs text-ink/70">{t('supplier.upTo', { kg: kg(p.maxKg) })}</span>
              </li>
            ))}
          </ul>
        </div>
      </Card>

      <section>
        <SectionHeader title={t('supplier.ordersTitle')} subtitle={t('supplier.ordersSub')} />
        {list.length === 0 ? (
          <EmptyState icon={<Inbox size={32} />} title={t('supplier.none')} body={t('supplier.noneBody')} />
        ) : (
          <ul className="space-y-3">
            {list.map((o) => {
              const product = getProduct(o.productId);
              const batch = o.batchId ? shipped.find((b) => b.id === o.batchId) : undefined;
              const { Icon, cls } = orderStatusStyle[o.status];
              return (
                <li key={o.id} className="rounded-2xl bg-white p-4 shadow-soft" data-testid="supplier-order">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold text-burgundy">{name(product?.name)} · <span className="tabular-nums">{kg(o.kg)}</span></p>
                      <p className="text-xs text-ink/70">{t('supplier.from')} · <span dir="ltr">{o.id}</span> · {dateTime(o.orderedAt)}</p>
                    </div>
                    <span className={`inline-flex items-center gap-1.5 text-sm font-semibold ${cls}`}><Icon size={15} aria-hidden />{t(`orders.status.${o.status}`)}</span>
                  </div>

                  {o.status === 'pending' && (
                    <div className="mt-3 flex gap-2">
                      <Button className="min-h-11 flex-1" onClick={() => respond(o.id, 'accepted')} data-testid="accept-order">
                        <CheckCircle2 size={16} aria-hidden /> {t('requests.accept')}
                      </Button>
                      <Button variant="secondary" className="min-h-11 flex-1" onClick={() => respond(o.id, 'declined')}>
                        <XCircle size={16} aria-hidden /> {t('requests.decline')}
                      </Button>
                    </div>
                  )}

                  {o.status === 'accepted' && product && (
                    <div className="mt-3 space-y-2 rounded-xl bg-cream p-3 text-sm">
                      <p>{t('supplier.willCreate')}</p>
                      <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs sm:grid-cols-4">
                        <div><dt className="text-ink/70">{t('supplier.batch')}</dt><dd className="font-mono" dir="ltr">{batchIdFor(product.id, nextNumber).id}</dd></div>
                        <div><dt className="text-ink/70">{t('supplier.lot')}</dt><dd className="font-mono" dir="ltr">{batchIdFor(product.id, nextNumber).lot}</dd></div>
                        <div><dt className="text-ink/70">{t('supplier.gtin')}</dt><dd className="font-mono" dir="ltr">{product.gtin}</dd></div>
                        <div><dt className="text-ink/70">{t('supplier.sensor')}</dt><dd className="inline-flex items-center gap-1"><Radio size={12} aria-hidden />{t('supplier.sensorSim')}</dd></div>
                      </dl>
                      <Button className="min-h-11" onClick={() => ship(o.id)} data-testid="ship-order">
                        <PackageCheck size={16} aria-hidden /> {t('supplier.ship')}
                      </Button>
                    </div>
                  )}

                  {o.status === 'shipped' && batch && (
                    <div className="mt-3 grid gap-4 sm:grid-cols-[11rem_1fr] sm:items-center">
                      <div className="ring-1 ring-peach rounded-2xl"><Sticker b={batch} /></div>
                      <div className="space-y-2 text-sm">
                        <p className="inline-flex items-start gap-1.5 font-semibold text-fresh-green-ink"><CheckCircle2 size={16} className="mt-0.5 shrink-0" aria-hidden />{t('supplier.shippedNote', { id: batch.id })}</p>
                        <p className="text-ink/80">{t('supplier.stickHint')}</p>
                        <div className="flex flex-wrap gap-2">
                          <Link to={passportHref(batch.id)} className={buttonClass('secondary', 'min-h-11')}><ExternalLink size={16} aria-hidden /> {t('supplier.openPassport')}</Link>
                          <Link to="/stickers" className={buttonClass('ghost', 'min-h-11 ring-1 ring-peach')}><Printer size={16} aria-hidden /> {t('supplier.print')}</Link>
                        </div>
                      </div>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
