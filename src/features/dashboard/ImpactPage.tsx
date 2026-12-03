// /impact page (built by chat 3 at the user's request; lives in the dashboard folder). Owner: chat 3.
import { motion } from 'framer-motion';
import { Droplets, HeartHandshake, Info, Scale, Tag, Truck } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Card, EmptyState, Page, SectionHeader, SimulatedDataBanner, StatTile, buttonClass } from '../../components/ui';
import { useImpactItems, type ImpactRoute } from './data';
import { useDashT } from './format';

// Validated categorical palette (dataviz validator: CVD + contrast pass on white). Fixed order, never cycled.
const ROUTES: ImpactRoute[] = ['discount', 'rescue', 'rerouted'];
const COLOR: Record<ImpactRoute, string> = { discount: '#E4572E', rescue: '#8E3A5C', rerouted: '#1F7FA3' };
const axisTick = { fontSize: 11, fill: '#2A1A1F99' };
const tooltipStyle = { borderRadius: 12, border: 'none', boxShadow: '0 4px 16px rgb(42 26 31 / 0.12)', fontSize: 12 };

export default function ImpactPage() {
  const { t, name, num, kg, dateTime } = useDashT();
  const [preview, setPreview] = useState(false);
  const { items, total } = useImpactItems(preview);

  const byRoute = useMemo(() => {
    const acc: Record<ImpactRoute, number> = { discount: 0, rescue: 0, rerouted: 0 };
    for (const i of items) if (i.route) acc[i.route] += i.summary.kgSaved;
    return acc;
  }, [items]);

  // Cumulative kg saved, stacked by route, one point per decision (starting from zero).
  const series = useMemo(() => {
    const run: Record<ImpactRoute, number> = { discount: 0, rescue: 0, rerouted: 0 };
    const out = [{ label: t('impact.start'), ...run }];
    for (const i of items) {
      if (i.route) run[i.route] += i.summary.kgSaved;
      out.push({ label: `${i.row.batch.id} · ${dateTime(i.t)}`, ...run });
    }
    return out;
  }, [items, t, dateTime]);

  const perProduct = useMemo(() => {
    const m = new Map<string, { product: string; kg: number; water: number; ids: Set<string> }>();
    for (const i of items) {
      const k = i.row.product.id;
      const cur = m.get(k) ?? { product: name(i.row.product.name), kg: 0, water: 0, ids: new Set<string>() };
      cur.kg += i.summary.kgSaved; cur.water += i.summary.waterSavedL; cur.ids.add(i.row.batch.id);
      m.set(k, cur);
    }
    // A split batch has several items: count each batch once.
    return [...m.values()].map(({ ids, ...v }) => ({ ...v, batches: ids.size })).sort((a, b) => b.kg - a.kg);
  }, [items, name]);

  const routeLabel = (r: string) => t(`impact.route.${r}`);

  return (
    <Page>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold">{t('impact.title')}</h1>
          <p className="mt-1 text-sm text-ink/70">{t('impact.subtitle')}</p>
        </div>
        <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl bg-white px-3 py-2 text-sm shadow-soft">
          <input type="checkbox" checked={preview} onChange={(e) => setPreview(e.target.checked)} className="size-4 accent-coral" />
          {t('impact.preview')}
        </label>
      </div>
      <SimulatedDataBanner />
      {preview && <p className="mb-4 rounded-xl bg-peach/50 px-4 py-2 text-sm">{t('impact.previewNote')}</p>}

      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatTile label={t('kpi.kgSaved')} value={total.kgSaved} unit={t('unit.kgShort')} icon={<Scale size={16} aria-hidden />} />
        <StatTile label={t('impact.route.discount')} value={byRoute.discount} unit={t('unit.kgShort')} icon={<Tag size={16} aria-hidden />} />
        <StatTile label={t('impact.route.rescue')} value={byRoute.rescue} unit={t('unit.kgShort')} icon={<HeartHandshake size={16} aria-hidden />} />
        <StatTile label={t('impact.route.rerouted')} value={byRoute.rerouted} unit={t('unit.kgShort')} icon={<Truck size={16} aria-hidden />} />
      </div>

      <Card className="mb-6 flex flex-wrap items-center gap-4 border-s-4 border-[#1F7FA3]">
        <Droplets size={28} className="text-[#1F7FA3]" aria-hidden />
        <div className="flex-1">
          <p className="text-sm text-ink/70">{t('kpi.water')}</p>
          <p className="font-heading text-3xl font-bold text-burgundy tabular-nums">
            {num(total.waterSavedL)} <span className="text-base font-medium text-ink/70">{t('unit.litres')}</span>
          </p>
          <p className="mt-1 flex items-start gap-1.5 text-sm text-ink/80"><Info size={15} className="mt-0.5 shrink-0" aria-hidden />{t('impact.waterNote')}</p>
        </div>
      </Card>

      {items.length === 0 ? (
        <EmptyState
          title={t('impact.empty')}
          body={t('impact.emptyBody')}
          action={<Link to="/dashboard" className={buttonClass()}>{t('impact.goDashboard')}</Link>}
        />
      ) : (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <SectionHeader title={t('impact.overTime')} subtitle={t('impact.overTimeSub')} />
            <motion.div dir="ltr" className="h-72" initial={{ clipPath: 'inset(0 100% 0 0)' }} animate={{ clipPath: 'inset(0 0% 0 0)' }} transition={{ duration: 0.9, ease: 'easeOut' }}>
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={series} margin={{ top: 8, right: 12, bottom: 24, left: 8 }}>
                  <CartesianGrid stroke="#2A1A1F" strokeOpacity={0.06} vertical={false} />
                  <XAxis dataKey="label" tick={false} axisLine={{ stroke: '#2A1A1F33' }}
                    label={{ value: t('impact.axisDecisions'), position: 'insideBottom', offset: -6, fontSize: 11, fill: '#2A1A1Fb3' }} />
                  <YAxis tick={axisTick} tickLine={false} axisLine={false} width={56} tickFormatter={(v) => num(Number(v))}
                    label={{ value: t('impact.axisKg'), angle: -90, position: 'insideLeft', offset: 0, fontSize: 11, fill: '#2A1A1Fb3', style: { textAnchor: 'middle' } }} />
                  <Tooltip contentStyle={tooltipStyle} formatter={(v, n) => [kg(Number(v)), routeLabel(String(n))]} />
                  <Legend formatter={(v) => <span className="text-xs text-ink">{routeLabel(String(v))}</span>} iconType="square" verticalAlign="top" height={28} />
                  {ROUTES.map((r) => (
                    <Area key={r} dataKey={r} stackId="1" type="stepAfter" stroke={COLOR[r]} strokeWidth={2} fill={COLOR[r]} fillOpacity={0.25} animationDuration={900} />
                  ))}
                </AreaChart>
              </ResponsiveContainer>
            </motion.div>
          </Card>

          <Card>
            <SectionHeader title={t('impact.byProduct')} subtitle={t('impact.byProductSub')} />
            <motion.div dir="ltr" className="h-56" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.5 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={perProduct} layout="vertical" margin={{ top: 4, right: 16, bottom: 20, left: 8 }}>
                  <CartesianGrid stroke="#2A1A1F" strokeOpacity={0.06} horizontal={false} />
                  <XAxis type="number" tick={axisTick} tickLine={false} axisLine={{ stroke: '#2A1A1F33' }} tickFormatter={(v) => num(Number(v))}
                    label={{ value: t('impact.axisKg'), position: 'insideBottom', offset: -10, fontSize: 11, fill: '#2A1A1Fb3' }} />
                  <YAxis type="category" dataKey="product" tick={axisTick} tickLine={false} axisLine={false} width={120} />
                  <Tooltip contentStyle={tooltipStyle} formatter={(v) => [kg(Number(v)), t('kpi.kgSaved')]} cursor={{ fill: '#F7D9C4', fillOpacity: 0.4 }} />
                  <Bar dataKey="kg" fill="#E4572E" radius={[0, 4, 4, 0]} barSize={22} animationDuration={900} />
                </BarChart>
              </ResponsiveContainer>
            </motion.div>
            <table className="mt-4 w-full text-sm">
              <thead className="text-xs uppercase tracking-wide text-ink/70">
                <tr>
                  <th className="py-2 text-start font-semibold">{t('col.product')}</th>
                  <th className="py-2 text-end font-semibold">{t('impact.batches')}</th>
                  <th className="py-2 text-end font-semibold">{t('kpi.kgSaved')}</th>
                  <th className="py-2 text-end font-semibold">{t('impact.waterCol')}</th>
                </tr>
              </thead>
              <tbody>
                {perProduct.map((p) => (
                  <tr key={p.product} className="border-t border-peach/60">
                    <td className="py-2">{p.product}</td>
                    <td className="py-2 text-end tabular-nums">{num(p.batches)}</td>
                    <td className="py-2 text-end tabular-nums">{kg(p.kg)}</td>
                    <td className="py-2 text-end tabular-nums">{num(p.water)} {t('unit.litres')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </div>
      )}
    </Page>
  );
}
