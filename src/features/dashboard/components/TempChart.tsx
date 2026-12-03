import { motion } from 'framer-motion';
import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { Batch, ProductProfile } from '../../../types';
import { useDashT } from '../format';

/** Mini temperature history (hourly), with the product's ideal temperature as a reference line. */
export function TempChart({ batch, product }: { batch: Batch; product: ProductProfile }) {
  const { t, num, dateTime } = useDashT();
  const start = new Date(batch.packedAt).getTime();
  const data = batch.readings
    .filter((_, i) => i % 4 === 0)
    .map((r) => ({ h: Math.round((new Date(r.t).getTime() - start) / 36e5), temp: r.tempC, at: r.t }));

  return (
    <motion.figure initial={{ opacity: 0, scaleY: 0.85 }} animate={{ opacity: 1, scaleY: 1 }} transition={{ duration: 0.4 }} style={{ originY: 1 }}>
      <figcaption className="mb-1 flex flex-wrap items-baseline justify-between gap-2 text-sm font-semibold text-burgundy">{t('drawer.tempTitle')}<span className="inline-flex items-center gap-1.5 text-xs font-normal text-ink/70"><span className="inline-block w-4 border-t-2 border-dashed border-fresh-green" aria-hidden />{t('drawer.ideal')} {num(product.idealTempC, 1)} °C</span></figcaption>
      <div dir="ltr" className="h-40">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 8, right: 8, bottom: 18, left: 0 }}>
            <CartesianGrid stroke="#2A1A1F" strokeOpacity={0.06} vertical={false} />
            <XAxis
              dataKey="h" type="number" domain={['dataMin', 'dataMax']} tickCount={5} tick={{ fontSize: 11, fill: '#2A1A1F99' }}
              tickLine={false} axisLine={{ stroke: '#2A1A1F33' }}
              label={{ value: t('drawer.tempX'), position: 'insideBottom', offset: -10, fontSize: 11, fill: '#2A1A1Fb3' }}
            />
            <YAxis
              width={52} tick={{ fontSize: 11, fill: '#2A1A1F99' }} tickLine={false} axisLine={false} unit=" °C"
            />
            <ReferenceLine y={product.idealTempC} stroke="#3E8E5E" strokeDasharray="4 4"/>
            <Tooltip
              formatter={(v) => [`${num(Number(v), 1)} °C`, t('drawer.temp')]}
              labelFormatter={(_, p) => (p?.[0]?.payload?.at ? dateTime(String(p[0].payload.at)) : '')}
              contentStyle={{ borderRadius: 12, border: 'none', boxShadow: '0 4px 16px rgb(42 26 31 / 0.12)', fontSize: 12 }}
            />
            <Line type="monotone" dataKey="temp" stroke="#E4572E" strokeWidth={2} dot={false} activeDot={{ r: 4 }} animationDuration={900} />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </motion.figure>
  );
}
