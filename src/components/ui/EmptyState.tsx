import { Inbox } from 'lucide-react';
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
