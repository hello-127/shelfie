// Distributor's plan (chat 6): Shelfie pre-fills the best split; the distributor ticks shops, edits kg, then sends a
// request to each shop. Shops answer in their own view; a decline makes the engine re-plan without that shop.
import { AlertTriangle, CheckCircle2, Send } from 'lucide-react';
import { useMemo, useState } from 'react';
import { nowFor } from '../../../data/demo';
import { routeBatch } from '../../../engine';
import { useStore, type Approval, type ApprovalPart } from '../../../state/store';
import type { Destination, RouteOption } from '../../../types';
import { declinedIds, decisionForType, partsOf, remainingKg, type BatchRow } from '../data';
import { useDashT } from '../format';
import { Button } from '../../../components/ui';

export function SplitEditor({ row, destinations, approval, onDone }: { row: BatchRow; destinations: Destination[]; approval?: Approval; onDone: () => void }) {
  const { t, name, kg, days } = useDashT();
  const role = useStore((s) => s.role);
  const approve = useStore((s) => s.approve);
  const addParts = useStore((s) => s.addParts);
  const remaining = remainingKg(approval, row);

  // Shops still available: not declined, not already holding a request for this batch.
  const taken = useMemo(() => new Set(partsOf(approval, row).filter((p) => p.status !== 'declined').map((p) => p.destinationId)), [approval, row]);
  const declined = useMemo(() => declinedIds(approval), [approval]);
  const pool = useMemo(() => destinations.filter((d) => !declined.has(d.id) && !taken.has(d.id)), [destinations, declined, taken]);

  // Engine suggestion for the kg still without a shop.
  const plan = useMemo(() => {
    if (remaining <= 0 || pool.length === 0) return undefined;
    return routeBatch({ ...row.batch, quantityKg: remaining }, { product: row.product, shelfLife: row.shelfLife, destinations: pool, now: nowFor(row.batch) });
  }, [remaining, pool, row]);
  const optionOf = (id: string): RouteOption | undefined =>
    plan ? [...(plan.allocations ?? []), plan.recommended, ...plan.alternatives].find((o) => o.destinationId === id) : undefined;

  const [kgBy, setKgBy] = useState<Record<string, number>>(() => {
    const init: Record<string, number> = {};
    for (const o of plan?.allocations ?? []) if (o.destinationId && o.feasible && o.allocatedKg > 0) init[o.destinationId] = Math.round(o.allocatedKg);
    // Rounding to whole kg can leave 1-2 kg over or under: give the difference to the biggest part.
    const ids = Object.keys(init);
    const sum = ids.reduce((a, id) => a + init[id]!, 0);
    ids.sort((a, b) => init[b]! - init[a]!);
    const planned = Math.round((plan?.allocations ?? []).reduce((a, x) => a + (x.feasible ? x.allocatedKg : 0), 0));
    const roomOf = (id: string) => { const d = destinations.find((x) => x.id === id); return d ? Math.floor(d.capacityKg - d.currentStockKg) : Infinity; };
    const diff = planned - sum;
    const fix = ids.find((id) => init[id]! + diff >= 0 && init[id]! + diff <= roomOf(id));
    if (fix && Math.abs(diff) <= ids.length) init[fix] = init[fix]! + diff;
    return init;
  });

  if (remaining <= 0) {
    return <p className="inline-flex items-center gap-1.5 text-sm font-semibold text-fresh-green-ink"><CheckCircle2 size={16} aria-hidden />{t('plan.allDone')}</p>;
  }

  const assigned = Object.values(kgBy).reduce((a, v) => a + v, 0);
  const left = remaining - assigned;
  const room = (d: Destination) => Math.max(0, Math.floor(d.capacityKg - d.currentStockKg));
  const overRoom = pool.filter((d) => (kgBy[d.id] ?? 0) > room(d));
  const toggle = (d: Destination, on: boolean) =>
    setKgBy((s) => {
      const next = { ...s };
      if (on) next[d.id] = Math.max(0, Math.min(room(d), remaining - assigned));
      else delete next[d.id];
      return next;
    });
  const setKg = (id: string, v: string) => {
    const n = Math.round(Number(v));
    if (!Number.isFinite(n) || n < 0) return;
    setKgBy((s) => ({ ...s, [id]: n }));
  };

  const send = () => {
    const now = new Date().toISOString();
    const parts: ApprovalPart[] = Object.entries(kgBy)
      .filter(([, v]) => v > 0)
      .map(([id, v]) => {
        const d = destinations.find((x) => x.id === id);
        return { destinationId: id, decision: optionOf(id)?.decision ?? decisionForType(d?.type), kg: v, status: 'pending', sentAt: now };
      });
    if (parts.length === 0) return;
    if (approval) addParts(row.batch.id, parts);
    else approve(row.batch.id, { destinationId: parts[0]!.destinationId, decision: parts[0]!.decision, approvedAt: now, role, parts });
    onDone();
  };

  const sendable = Object.values(kgBy).filter((v) => v > 0).length;
  // Feasible shops first (pre-filled ones on top), then the ones that would reject the batch.
  const sorted = [...pool].sort((a, b) => {
    const score = (d: Destination) => (kgBy[d.id] !== undefined ? 0 : optionOf(d.id)?.feasible ? 1 : 2);
    return score(a) - score(b);
  });

  return (
    <div className="space-y-3">
      <div>
        <p className="text-sm font-semibold">{approval ? t('plan.replanTitle', { kg: kg(remaining) }) : t('plan.title')}</p>
        <p className="text-xs text-ink/70">{t('plan.subtitle')}</p>
      </div>
      <ul className="divide-y divide-peach/70 rounded-xl ring-1 ring-peach">
        {sorted.map((d) => {
          const o = optionOf(d.id);
          const ok = !!o?.feasible;
          const on = kgBy[d.id] !== undefined;
          return (
            <li key={d.id} className={`flex flex-wrap items-center gap-2 px-3 py-2 text-sm ${ok ? '' : 'opacity-60'}`}>
              <label className="flex min-h-11 flex-1 cursor-pointer items-center gap-2">
                <input type="checkbox" className="size-4 accent-coral-dark" checked={on} disabled={!ok} onChange={(e) => toggle(d, e.target.checked)} />
                <span className="min-w-0">
                  <span className="block font-medium">{name(d.name)}</span>
                  <span className="block text-xs text-ink/70">
                    {ok
                      ? `${t(`decision.${o!.decision}`)} · ${t('drawer.onArrival', { days: days(o!.daysLeftOnArrival) })} · ${t('plan.room', { kg: kg(room(d)) })}`
                      : t('plan.wouldReject')}
                  </span>
                </span>
              </label>
              {on && (
                <label className="flex items-center gap-1 text-xs text-ink/70">
                  <input
                    type="number" min={0} step={10} inputMode="numeric" value={kgBy[d.id]}
                    onChange={(e) => setKg(d.id, e.target.value)}
                    className="min-h-11 w-24 rounded-xl border border-peach bg-white px-2 py-1 text-end text-sm tabular-nums text-ink"
                    aria-label={t('plan.kgFor', { shop: name(d.name) })}
                  />
                  kg
                </label>
              )}
            </li>
          );
        })}
      </ul>
      <div aria-live="polite" className="text-sm">
        <p className="tabular-nums">{t('plan.assigned', { kg: kg(assigned), total: kg(remaining) })}</p>
        {left > 0 && (
          <p className="mt-1 inline-flex items-center gap-1.5 font-semibold text-fresh-red"><AlertTriangle size={15} aria-hidden />{t('plan.left', { kg: kg(left) })}</p>
        )}
        {left < 0 && (
          <p className="mt-1 inline-flex items-center gap-1.5 font-semibold text-fresh-red"><AlertTriangle size={15} aria-hidden />{t('plan.over', { kg: kg(-left) })}</p>
        )}
      </div>
      {overRoom.map((d) => (
        <p key={d.id} className="inline-flex items-center gap-1.5 text-sm font-semibold text-fresh-red"><AlertTriangle size={15} aria-hidden />{t('plan.overRoom', { shop: name(d.name), kg: kg(room(d)) })}</p>
      ))}
      <Button onClick={send} disabled={sendable === 0 || left < 0 || overRoom.length > 0} className="min-h-11">
        <Send size={16} aria-hidden /> {t('plan.send', { count: sendable })}
      </Button>
    </div>
  );
}
