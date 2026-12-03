// Mini + full trip charts (Recharts). Owner: chat 4.
import { useReducedMotion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import {
  Area, CartesianGrid, ComposedChart, Line, LineChart, ReferenceArea, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import type { ChartPoint, Excursion } from './trip';
import { useFormat } from './usePassport';

const NEUTRAL = '#8A7A80';
const RED = '#B23A3A';
const GREEN = '#3E8E5E';
const AMBER = '#F29E4C';

/** Small whole-trip temperature sparkline; too-warm stretches drawn in red. */
export function MiniTempChart({ points, band }: { points: ChartPoint[]; band: { lo: number; hi: number } }) {
  const { t } = useTranslation('passport');
  const reduce = useReducedMotion();
  return (
    <div className="h-28 w-full" dir="ltr" role="img" aria-label={t('chart.miniLabel')}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={points} margin={{ top: 6, right: 4, bottom: 0, left: 4 }}>
          <YAxis hide domain={['dataMin - 1', 'dataMax + 1']} />
          <XAxis dataKey="ts" type="number" domain={['dataMin', 'dataMax']} hide />
          <ReferenceArea y1={band.lo} y2={band.hi} fill={GREEN} fillOpacity={0.1} ifOverflow="extendDomain" />
          <Line type="monotone" dataKey="temp" stroke={NEUTRAL} strokeWidth={2} dot={false}
            isAnimationActive={!reduce} animationDuration={1200} />
          <Line type="monotone" dataKey="warm" stroke={RED} strokeWidth={3} dot={false} connectNulls={false}
            isAnimationActive={!reduce} animationDuration={1200} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Full temperature + humidity chart, ideal band shaded, excursions highlighted. */
export function FullTripChart({ points, band, excursions }: { points: ChartPoint[]; band: { lo: number; hi: number }; excursions: Excursion[] }) {
  const { t } = useTranslation('passport');
  const f = useFormat();
  const reduce = useReducedMotion();
  return (
    <div dir="ltr">
      <div className="h-72 w-full" role="img" aria-label={t('chart.fullLabel')}>
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={points} margin={{ top: 8, right: 0, bottom: 0, left: -12 }}>
            <CartesianGrid stroke="#F7D9C4" strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="ts" type="number" domain={['dataMin', 'dataMax']} tickFormatter={f.day}
              tick={{ fontSize: 11, fill: '#2A1A1F99' }} tickCount={5} />
            <YAxis yAxisId="t" tick={{ fontSize: 11, fill: '#2A1A1F99' }} unit="°" width={44} domain={['dataMin - 1', 'dataMax + 1']} allowDecimals={false} />
            <YAxis yAxisId="h" orientation="right" domain={[0, 100]} tick={{ fontSize: 11, fill: '#2A1A1F99' }} unit="%" width={40} />
            <ReferenceArea yAxisId="t" y1={band.lo} y2={band.hi} fill={GREEN} fillOpacity={0.12} ifOverflow="extendDomain" />
            {excursions.map((e) => (
              <ReferenceArea key={e.start} yAxisId="t" x1={e.start} x2={e.end} fill={RED} fillOpacity={0.12} />
            ))}
            <Area yAxisId="h" type="monotone" dataKey="rh" stroke={AMBER} strokeWidth={1.5} fill={AMBER} fillOpacity={0.08}
              dot={false} isAnimationActive={!reduce} animationDuration={1400} name={t('chart.humidity')} />
            <Line yAxisId="t" type="monotone" dataKey="temp" stroke={NEUTRAL} strokeWidth={2} dot={false}
              isAnimationActive={!reduce} animationDuration={1400} name={t('chart.temperature')} />
            <Line yAxisId="t" type="monotone" dataKey="warm" stroke={RED} strokeWidth={3} dot={false} connectNulls={false}
              isAnimationActive={!reduce} animationDuration={1400} name={t('chart.tooWarm')} legendType="none" />
            <Tooltip
              labelFormatter={(v) => f.dateTime(Number(v))}
              formatter={(value, name) => [`${value ?? ''}${name === t('chart.humidity') ? '%' : ' °C'}`, name]}
              contentStyle={{ borderRadius: 12, border: 'none', boxShadow: '0 4px 16px rgb(42 26 31 / 0.12)', fontSize: 12 }}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
      <ChartLegend />
    </div>
  );
}

function ChartLegend() {
  const { t } = useTranslation('passport');
  const items = [
    { c: NEUTRAL, l: t('chart.temperature'), line: true },
    { c: AMBER, l: t('chart.humidity'), line: true },
    { c: GREEN, l: t('chart.idealBand'), line: false },
    { c: RED, l: t('chart.tooWarm'), line: false },
  ];
  return (
    <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink/70" dir="auto">
      {items.map((i) => (
        <li key={i.l} className="inline-flex items-center gap-1.5">
          <span aria-hidden className={i.line ? 'h-0.5 w-4' : 'h-3 w-3 rounded-sm opacity-40'} style={{ background: i.c }} />
          {i.l}
        </li>
      ))}
    </ul>
  );
}
