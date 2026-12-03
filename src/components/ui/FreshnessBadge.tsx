import { AlertTriangle, CheckCircle2, Clock } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { FreshnessLabel } from '../../types';

// Freshness colour is ALWAYS paired with an icon + word (never colour alone).
const map = {
  green: { cls: 'bg-fresh-green/12 text-fresh-green-ink ring-fresh-green/30', Icon: CheckCircle2 },
  yellow: { cls: 'bg-fresh-yellow/18 text-[#76550b] ring-fresh-yellow/40', Icon: Clock },
  red: { cls: 'bg-fresh-red/12 text-fresh-red ring-fresh-red/30', Icon: AlertTriangle },
} as const;

export function FreshnessBadge({ label, text }: { label: FreshnessLabel; text?: string }) {
  const { t } = useTranslation();
  const { cls, Icon } = map[label];
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ${cls}`}>
      <Icon size={14} aria-hidden />
      {text ?? t(`freshness.${label}`)}
    </span>
  );
}
