import { animate, useReducedMotion } from 'framer-motion';
import { useEffect, useState, type ReactNode } from 'react';
import { Card } from './Card';

export function StatTile({ label, value, unit, decimals = 0, icon }: { label: string; value: number; unit?: string; decimals?: number; icon?: ReactNode }) {
  const reduce = useReducedMotion();
  const [shown, setShown] = useState(reduce ? value : 0);
  useEffect(() => {
    if (reduce) { setShown(value); return; }
    const c = animate(0, value, { duration: 1.1, ease: 'easeOut', onUpdate: setShown });
    return () => c.stop();
  }, [value, reduce]);
  return (
    <Card>
      <div className="flex items-center gap-2 text-sm text-ink/70">{icon}{label}</div>
      <div className="mt-2 font-heading text-3xl font-bold text-burgundy tabular-nums">
        {shown.toLocaleString(undefined, { maximumFractionDigits: decimals, minimumFractionDigits: decimals })}
        {unit && <span className="ms-1 text-base font-medium text-ink/70">{unit}</span>}
      </div>
    </Card>
  );
}
