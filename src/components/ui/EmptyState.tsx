import { Inbox, Loader2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { ReactNode } from 'react';

export function EmptyState({ title, body, action, icon }: { title: string; body?: string; action?: ReactNode; icon?: ReactNode }) {
  return (
    <div className="flex flex-col items-center rounded-2xl border border-dashed border-peach bg-white/60 px-6 py-12 text-center">
      <div className="mb-3 text-amber">{icon ?? <Inbox size={36} />}</div>
      <h3 className="text-lg font-semibold">{title}</h3>
      {body && <p className="mt-1 max-w-md text-sm text-ink/70">{body}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

/** Loading state for lazy routes (spinner respects reduced motion). */
export function PageLoading() {
  const { t } = useTranslation();
  return (
    <div role="status" className="flex flex-1 items-center justify-center py-24 text-ink/70">
      <Loader2 size={28} className="animate-spin text-coral-dark motion-reduce:animate-none" aria-hidden />
      <span className="ms-3 text-sm">{t('loading')}</span>
    </div>
  );
}
