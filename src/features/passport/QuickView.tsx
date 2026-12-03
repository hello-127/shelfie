// Passport quick view: hero, trip summary, stage, timeline. Owner: chat 4.
import { motion } from 'framer-motion';
import {
  AlertOctagon, Anchor, Box, CloudOff, DoorOpen, Flag, MapPin, PackageCheck, Radio, ScanLine, Ship, Snowflake,
  ThermometerSun, Timer, Truck, Warehouse, Wifi,
} from 'lucide-react';
import type { ComponentType } from 'react';
import { useTranslation } from 'react-i18next';
import { Badge, Card, FreshnessBadge } from '../../components/ui';
import type { BatchEventType, ScanEvent } from '../../types';
import { MiniTempChart } from './TripCharts';
import { idealBand } from './trip';
import { type PassportData, useFormat, useRangeText } from './usePassport';

export function Hero({ d, showIds }: { d: PassportData; showIds: boolean }) {
  const { t, i18n } = useTranslation('passport');
  const f = useFormat();
  const range = useRangeText();
  const { batch, product, shelfLife: sl } = d;
  const lang = i18n.language === 'ar' ? 'ar' : 'en';
  const p50 = Math.max(0, sl.p50);
  return (
    <Card className="overflow-hidden">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wide text-coral-dark">{t('common:pages.passport')}</p>
          <h1 className="mt-1 text-2xl font-bold leading-tight sm:text-3xl" data-testid="passport-product">{product.name[lang]}</h1>
          <p className="mt-1 inline-flex items-center gap-1 text-sm text-ink/70">
            <MapPin size={14} aria-hidden /> {t('hero.origin', { country: f.country(batch.origin) })}
          </p>
        </div>
        <motion.div
          key={sl.label}
          initial={{ scale: 0.4, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: 'spring', stiffness: 380, damping: 16, delay: 0.15 }}
          className="shrink-0 [&>span]:px-4 [&>span]:py-2 [&>span]:text-base [&_svg]:h-5 [&_svg]:w-5"
          data-testid="freshness-badge"
        >
          <FreshnessBadge label={sl.label} />
        </motion.div>
      </div>

      <div className="mt-5 rounded-2xl bg-cream px-4 py-4">
        <p className="text-sm text-ink/70">{t('hero.daysLeft')}</p>
        <motion.p
          key={range(sl.p10, sl.p90)}
          initial={{ opacity: 0, y: -8, color: '#E4572E' }}
          animate={{ opacity: 1, y: 0, color: '#5A1F2B' }}
          transition={{ duration: 0.9, ease: 'easeOut' }}
          className="font-heading text-4xl font-bold text-burgundy"
          data-testid="days-range"
        >
          {range(sl.p10, sl.p90)}
        </motion.p>
        <p className="mt-1 text-sm text-ink/70">
          {t('hero.likely', { days: f.n1(p50) })} · {t('hero.confidence', { level: t(`confidence.${sl.confidence}`) })}
        </p>
        {!sl.safe && (
          <p className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-fresh-red/12 px-3 py-1.5 text-sm font-semibold text-fresh-red">
            <AlertOctagon size={16} aria-hidden /> {t('hero.unsafe')}
          </p>
        )}
        <p className="mt-2 text-xs text-ink/70">{t('hero.asOf', { time: f.dateTime(Date.parse(d.batch.readings.at(-1)?.t ?? d.batch.packedAt)) })}</p>
      </div>

      {showIds && (
        <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
          <div><dt className="text-ink/70">{t('hero.lot')}</dt><dd className="font-mono font-semibold" dir="ltr">{batch.lot}</dd></div>
          <div><dt className="text-ink/70">{t('hero.gtin')}</dt><dd className="font-mono font-semibold" dir="ltr">{batch.gtin}</dd></div>
        </dl>
      )}
    </Card>
  );
}

export function TripSummary({ d, showChart }: { d: PassportData; showChart: boolean }) {
  const { t } = useTranslation('passport');
  const f = useFormat();
  const { stats } = d;
  const band = idealBand(d.product);
  const tiles = [
    { Icon: Timer, label: t('summary.duration'), value: t('units.hours', { n: f.n0(stats.durationH) }) },
    { Icon: ThermometerSun, label: t('summary.outside'), value: t('units.hours', { n: f.n1(stats.hoursTooWarm + stats.hoursTooCold) }), warn: stats.hoursTooWarm > 0.5 },
    { Icon: ThermometerSun, label: t('summary.maxTemp'), value: `${f.n1(stats.maxTemp)} °C`, warn: stats.maxTemp > band.hi },
  ];
  return (
    <Card>
      <h2 className="text-lg font-semibold">{t('summary.title')}</h2>
      {showChart && (
        <>
          <MiniTempChart points={d.points} band={band} />
          <p className="text-xs text-ink/70">
            {t('summary.chartHint', { lo: band.lo, hi: band.hi })}
          </p>
        </>
      )}
      <div className="mt-4 grid grid-cols-3 gap-2">
        {tiles.map((x) => (
          <div key={x.label} className={`rounded-xl px-3 py-2.5 ${x.warn ? 'bg-fresh-red/10' : 'bg-cream'}`}>
            <p className="text-[11px] leading-tight text-ink/70">{x.label}</p>
            <p className={`mt-1 font-heading text-lg font-bold ${x.warn ? 'text-fresh-red' : 'text-burgundy'}`}>{x.value}</p>
          </div>
        ))}
      </div>
    </Card>
  );
}

export function StageCard({ d }: { d: PassportData }) {
  const { t } = useTranslation('passport');
  const live = d.batch.connectivity === 'live';
  return (
    <Card className="flex flex-wrap items-center gap-2">
      <Badge tone="burgundy"><Truck size={13} aria-hidden /> {t(`stage.${d.batch.stage}`)}</Badge>
      <Badge tone={live ? 'coral' : 'neutral'}>
        {live ? (
          <span className="relative flex h-2 w-2" aria-hidden>
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-coral opacity-60 motion-reduce:animate-none" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-coral" />
          </span>
        ) : <CloudOff size={13} aria-hidden />}
        {t(`connectivity.${d.batch.connectivity}`)}
      </Badge>
      <span className="text-xs text-ink/70">{live ? t('connectivity.liveHint') : t('connectivity.sfHint')}</span>
      {live && <Wifi size={14} className="ms-auto text-coral-dark" aria-hidden />}
    </Card>
  );
}

const eventIcons: Record<BatchEventType, ComponentType<{ size?: number; className?: string }>> = {
  packed: Box,
  precooled: Snowflake,
  departed: Truck,
  arrived_port: Anchor,
  customs_cleared: PackageCheck,
  arrived_warehouse: Warehouse,
  dispatched: Ship,
  door_open: DoorOpen,
  reefer_failure: AlertOctagon,
  port_delay: Timer,
};
const risky = new Set<BatchEventType>(['door_open', 'reefer_failure', 'port_delay']);

export function Timeline({ d, scans }: { d: PassportData; scans: ScanEvent[] }) {
  const { t } = useTranslation('passport');
  const f = useFormat();
  const events = [...d.batch.events].sort((a, b) => a.t.localeCompare(b.t));
  const recentScans = scans.slice(-6).reverse();
  return (
    <Card>
      <h2 className="text-lg font-semibold">{t('timeline.title')}</h2>
      <ol className="relative mt-4 space-y-4 border-s-2 border-peach ps-5">
        {events.map((e, i) => {
          const Icon = eventIcons[e.type] ?? Radio;
          const warn = risky.has(e.type);
          return (
            <motion.li key={`${e.t}-${i}`} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 * i }} className="relative">
              <span className={`absolute -start-[31px] top-0.5 flex h-6 w-6 items-center justify-center rounded-full ring-4 ring-white ${warn ? 'bg-fresh-red text-white' : 'bg-peach text-burgundy'}`}>
                <Icon size={13} aria-hidden />
              </span>
              <p className={`text-sm font-semibold ${warn ? 'text-fresh-red' : 'text-ink'}`}>{t(`events.${e.type}`)}</p>
              <p className="text-xs text-ink/70">
                {f.dateTime(e.t)}{e.place ? ` · ${t(`places.${e.place}`, { defaultValue: e.place })}` : ''}
              </p>
            </motion.li>
          );
        })}
      </ol>
      {recentScans.length > 0 && (
        <div className="mt-6" data-testid="scan-log">
          <h3 className="text-sm font-semibold text-burgundy">{t('timeline.scans')}</h3>
          <ul className="mt-2 space-y-2">
            {recentScans.map((s, i) => (
              <li key={`${s.time}-${i}`} className="flex items-start gap-2 text-sm">
                {s.flag ? <Flag size={15} className="mt-0.5 shrink-0 text-fresh-red" aria-hidden /> : <ScanLine size={15} className="mt-0.5 shrink-0 text-coral-dark" aria-hidden />}
                <span>
                  <span className="font-medium">{s.flag ? t('timeline.flagged', { problem: t(`flags.${s.flag}`) }) : t('timeline.scannedBy', { role: t(`common:role.${s.role}`) })}</span>
                  <span className="block text-xs text-ink/70">{f.dateTime(s.time)} · {t(`places.${s.place}`, { defaultValue: s.place })}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Card>
  );
}
