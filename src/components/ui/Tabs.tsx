export interface TabItem<K extends string> { key: K; label: string }

export function Tabs<K extends string>({ items, value, onChange }: { items: TabItem<K>[]; value: K; onChange: (k: K) => void }) {
  return (
    <div role="tablist" className="inline-flex gap-1 rounded-xl bg-peach/50 p-1">
      {items.map((it) => (
        <button
          key={it.key}
          role="tab"
          aria-selected={value === it.key}
          onClick={() => onChange(it.key)}
          className={`rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${value === it.key ? 'bg-white text-burgundy shadow-soft' : 'text-ink/70 hover:text-burgundy'}`}
        >
          {it.label}
        </button>
      ))}
    </div>
  );
}
