import { CheckCircle2, CloudUpload, Radio } from 'lucide-react';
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

/** Shows "Approved: <destination>" when a human decision exists for the batch. */
export function ApprovalNote({ batchId }: { batchId: string }) {
  const { t, name } = useDashT();
  const approval = useStore((s) => s.approvals[batchId]);
  const destinations = useDestinations();
  if (!approval) return null;
  const dest = destinations.find((d) => d.id === approval.destinationId);
  return (
    <span className="inline-flex items-center gap-1 text-xs font-semibold text-fresh-green-ink">
      <CheckCircle2 size={14} aria-hidden />
      {t('approval.approvedTo', { dest: dest ? name(dest.name) : t(`decision.${approval.decision}`) })}
    </span>
  );
}
