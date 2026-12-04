import { CheckCircle2, Clock, CloudUpload, Radio, XCircle } from 'lucide-react';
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
    const Icon = n("declined") ? XCircle : n("pending") ? Clock : CheckCircle2;
    const cls = n("declined") ? "text-fresh-red" : n("pending") ? "text-ink/70" : "text-fresh-green-ink";
    const key = n("declined") ? "approval.needsReplan" : n("pending") ? "approval.waiting" : "approval.allAccepted";
    return (
      <span className={`inline-flex items-center gap-1 text-xs font-semibold ${cls}`}>
        <Icon size={14} aria-hidden />
        {t(key, { count: n("pending"), shops: parts.length })}
      </span>
    );
  }
  return (
    <ul className="space-y-1 text-sm">
      {parts.map((p, i) => {
        const Icon = p.status === "accepted" ? CheckCircle2 : p.status === "declined" ? XCircle : Clock;
        const cls = p.status === "accepted" ? "text-fresh-green-ink" : p.status === "declined" ? "text-fresh-red" : "text-ink/70";
        return (
          <li key={`${p.destinationId}-${i}`} className={`flex items-center gap-1.5 ${cls}`}>
            <Icon size={15} aria-hidden />
            <span>{t(`part.${p.status}`, { dest: destName(p.destinationId), kg: kg(p.kg) })}</span>
          </li>
        );
      })}
    </ul>
  );
}
