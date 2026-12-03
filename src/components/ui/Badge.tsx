import type { ReactNode } from 'react';

type Tone = 'neutral' | 'coral' | 'amber' | 'burgundy';
const tones: Record<Tone, string> = {
  neutral: 'bg-peach/60 text-ink',
  coral: 'bg-coral/15 text-coral-dark',
  amber: 'bg-amber/20 text-ink',
  burgundy: 'bg-burgundy text-white',
};

export function Badge({ tone = 'neutral', children, className = '' }: { tone?: Tone; children: ReactNode; className?: string }) {
  return <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${tones[tone]} ${className}`}>{children}</span>;
}
