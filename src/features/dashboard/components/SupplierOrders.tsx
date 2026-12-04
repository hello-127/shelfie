// Distributor side of buying: order a product from a supplier and follow the order until it ships.
// When the supplier ships, the new batch (with its passport) joins the batch list below as "In transit".
import { CheckCircle2, Clock, PackagePlus, Send, Truck, XCircle } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Button, Card, SectionHeader } from '../../../components/ui';
import { getProduct } from '../../../data';
import { getSupplier, suppliers, type SupplyOrder } from '../../../data/suppliers';
import { useStore } from '../../../state/store';
import { passportHref, useDashT } from '../format';

export const orderStatusStyle = {
  pending: { Icon: Clock, cls: 'text-ink/70' },
  accepted: { Icon: PackagePlus, cls: 'text-burgundy' },
  declined: { Icon: XCircle, cls: 'text-fresh-red' },
  shipped: { Icon: Truck, cls: 'text-fresh-green-ink' },
} as const;

export function SupplierOrders() {
  const { t, name, kg } = useDashT();
  const orders = useStore((s) => s.supplyOrders);
  const placeOrder = useStore((s) => s.placeOrder);
  const [open, setOpen] = useState(false);
  const [supplierId, setSupplierId] = useState(suppliers[0]?.id ?? '');
  const supplier = getSupplier(supplierId);
  const [productId, setProductId] = useState(supplier?.products[0]?.productId ?? '');
  const offer = supplier?.products.find((p) => p.productId === productId) ?? supplier?.products[0];
  const [amount, setAmount] = useState('1000');
  const n = Math.round(Number(amount));
  const valid = !!supplier && !!offer && Number.isFinite(n) && n >= 50 && n <= offer.maxKg;
  const [sent, setSent] = useState(false);

  const pickSupplier = (id: string) => {
    setSupplierId(id);
    setProductId(getSupplier(id)?.products[0]?.productId ?? '');
  };
  const send = () => {
    if (!valid || !supplier || !offer) return;
    const now = new Date().toISOString();
    const order: SupplyOrder = { id: `PO-${Date.now().toString(36).toUpperCase()}`, supplierId: supplier.id, productId: offer.productId, kg: n, status: 'pending', orderedAt: now };
    placeOrder(order);
    setOpen(false);
    setSent(true);
  };

  const recent = [...orders].reverse().slice(0, 6);

  return (
    <section className="mb-8" data-testid="supplier-orders">
      <SectionHeader
        title={t('orders.title')}
        subtitle={t('orders.subtitle')}
        action={
          <Button onClick={() => { setOpen((v) => !v); setSent(false); }} className="min-h-11" data-testid="new-order">
            <PackagePlus size={16} aria-hidden /> {t('orders.new')}
          </Button>
        }
      />
      {open && (
        <Card className="mb-3 grid gap-3 sm:grid-cols-[1fr_1fr_10rem_auto] sm:items-end">
          <label className="block text-sm">
            <span className="mb-1 block font-semibold text-burgundy">{t('orders.supplier')}</span>
            <select value={supplierId} onChange={(e) => pickSupplier(e.target.value)} className="min-h-11 w-full rounded-xl border border-peach bg-white px-3 py-2" data-testid="order-supplier">
              {suppliers.map((s) => <option key={s.id} value={s.id}>{name(s.name)}</option>)}
            </select>
          </label>
          <label className="block text-sm">
            <span className="mb-1 block font-semibold text-burgundy">{t('orders.product')}</span>
            <select value={offer?.productId ?? ''} onChange={(e) => setProductId(e.target.value)} className="min-h-11 w-full rounded-xl border border-peach bg-white px-3 py-2" data-testid="order-product">
              {supplier?.products.map((p) => <option key={p.productId} value={p.productId}>{name(getProduct(p.productId)?.name)}</option>)}
            </select>
          </label>
          <label className="block text-sm">
            <span className="mb-1 block font-semibold text-burgundy">{t('orders.kg')}</span>
            <input
              type="number" min={50} step={50} inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value)}
              className="min-h-11 w-full rounded-xl border border-peach bg-white px-3 py-2 text-end tabular-nums" data-testid="order-kg"
            />
          </label>
          <Button onClick={send} disabled={!valid} className="min-h-11" data-testid="send-order">
            <Send size={16} aria-hidden /> {t('orders.send')}
          </Button>
          {offer && <p className={`text-xs sm:col-span-4 ${valid ? 'text-ink/70' : 'font-semibold text-fresh-red'}`}>{t('orders.max', { kg: kg(offer.maxKg) })}</p>}
        </Card>
      )}
      {sent && <p className="mb-3 inline-flex items-center gap-1.5 text-sm font-semibold text-fresh-green-ink"><CheckCircle2 size={16} aria-hidden />{t('orders.sentNote')}</p>}
      {recent.length === 0 ? (
        <p className="text-sm text-ink/70">{t('orders.none')}</p>
      ) : (
        <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {recent.map((o) => {
            const { Icon, cls } = orderStatusStyle[o.status];
            return (
              <li key={o.id} className="rounded-2xl bg-white p-4 text-sm shadow-soft" data-testid="order-row">
                <p className="font-semibold text-burgundy">{name(getProduct(o.productId)?.name)} · <span className="tabular-nums">{kg(o.kg)}</span></p>
                <p className="text-xs text-ink/70">{name(getSupplier(o.supplierId)?.name)} · <span dir="ltr">{o.id}</span></p>
                <p className={`mt-2 inline-flex items-center gap-1.5 font-semibold ${cls}`}>
                  <Icon size={15} aria-hidden />
                  {t(`orders.status.${o.status}`)}
                  {o.batchId && <Link to={passportHref(o.batchId)} className="font-mono text-xs text-coral-dark underline-offset-2 hover:underline" dir="ltr">{o.batchId}</Link>}
                </p>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
