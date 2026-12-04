import { Ban, CheckCircle2, Clock, CloudUpload, Lock, Radio, XCircle } from 'lucide-react';
import { getBatch } from '../../../data';
import type { Connectivity } from '../../../types';
import { useStore } from '../../../state/store';
import { useDestinations } from '../data';
import { useDashT } from '../format';

export function ConnectivityChip({ value }: { value: Connectivity }) {
  const { t } = useDashT();
  const live = value === 'live';
  const Icon = live ? Radio : CloudUpload;
  return (
    <span className={`inline-flex items-center gap-1 whitespace-nowrap text-xs font-medium ${live ? 'text-fresh-green-ink' : 'text-ink/70'}`}>
      <Icon size={14} aria-hidden />
      {t(`connectivity.${value}`)}
    </span>
  );
}

/** Approval status for a batch: one line per shop request (waiting / accepted / declined). */
export function ApprovalNote({ batchId, detailed = false }: { batchId: string; detailed?: boolean }) {
  const { t, name, kg } = useDashT();
  const approval = useStore((s) => s.approvals[batchId]);
  const cancelPart = useStore((s) => s.cancelPart);
  const destinations = useDestinations();
  if (!approval) return null;
  const destName = (id: string | null) => {
    const d = destinations.find((x) => x.id === id);
    return d ? name(d.name) : t(`decision.${approval.decision}`);
  };
  if (!approval.parts) {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-semibold text-fresh-green-ink">
        <CheckCircle2 size={14} aria-hidden />
        {t("approval.approvedTo", { dest: destName(approval.destinationId) })}
      </span>
    );
  }
  const parts = approval.parts;
  if (!detailed) {
    const n = (st: string) => parts.filter((p) => p.status === st).length;
    const activeKg = parts.filter((p) => p.status === "pending" || p.status === "accepted").reduce((x, p) => x + p.kg, 0);
    const qty = getBatch(batchId)?.quantityKg ?? 0;
    const gap = activeKg < qty - 0.5;
    const Icon = gap ? XCircle : n("pending") ? Clock : CheckCircle2;
    const cls = gap ? "text-fresh-red" : n("pending") ? "text-ink/70" : "text-fresh-green-ink";
    const key = gap ? "approval.needsReplan" : n("pending") ? "approval.waiting" : "approval.allAccepted";
    return (
      <span className={`inline-flex items-center gap-1 text-xs font-semibold ${cls}`}>
        <Icon size={14} aria-hidden />
        {t(key, { count: n("pending"), shops: parts.length })}
      </span>
    );
  }
  const style = {
    pending: { Icon: Clock, cls: "text-ink/70" },
    accepted: { Icon: CheckCircle2, cls: "text-fresh-green-ink" },
    declined: { Icon: XCircle, cls: "text-fresh-red" },
    cancelled: { Icon: Ban, cls: "text-ink/70 line-through decoration-ink/40" },
  } as const;
  return (
    <div className="space-y-2">
      <ul className="space-y-1 text-sm">
        {parts.map((p, i) => {
          const { Icon, cls } = style[p.status];
          return (
            <li key={`${p.destinationId}-${i}`} className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className={`inline-flex items-center gap-1.5 ${cls}`}>
                <Icon size={15} aria-hidden />
                {t(`part.${p.status}`, { dest: destName(p.destinationId), kg: kg(p.kg) })}
              </span>
              {p.status === "pending" && (
                <button type="button" onClick={() => cancelPart(batchId, p.destinationId)} className="min-h-9 rounded-xl px-2 text-xs font-semibold text-coral-dark underline-offset-2 hover:underline" data-testid="cancel-request">
                  {t("part.cancel")}
                </button>
              )}
            </li>
          );
        })}
      </ul>
      {parts.some((p) => p.status === "accepted") && (
        <p className="inline-flex items-start gap-1.5 text-xs text-ink/70"><Lock size={13} className="mt-0.5 shrink-0" aria-hidden />{t("part.lockedNote")}</p>
      )}
    </div>
  );
}
