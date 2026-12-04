// Landing page (/). Short and visual: hero + live demo QR, problem, 5 steps, 4 roles.
import { motion } from 'framer-motion';
import {
  ArrowRight, BarChart3, Brain, CheckCircle2, HandHeart, LayoutDashboard, Printer, Radio, Route, ScanLine, Store,
  Truck, Warehouse, XCircle, type LucideIcon,
} from 'lucide-react';
import QRCode from 'qrcode';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router-dom';
import { Badge, buttonClass, Card, FreshnessBadge, LogoMark, Page, SimulatedDataBanner } from '../../components/ui';
import { getBatch } from '../../data';
import { digitalLinkPath } from '../../data/gs1';
import { useStore } from '../../state/store';
import type { Role } from '../../types';
import { useFormat, usePassport, useRangeText } from '../passport/usePassport';

/** The one chicken example used across landing, dashboard and passport. */
export const DEMO_BATCH_ID = 'SHF-CHI-001';
const EXAMPLE_SHOPS = ['dest-sup-a', 'dest-sup-b', 'dest-sup-c'];

const stats = [
  { key: 'imports', value: '~90%', verify: true },
  { key: 'loss', value: '13%', verify: false },
  { key: 'waste', value: '19%', verify: false },
] as const;

const steps: { key: string; Icon: LucideIcon }[] = [
  { key: 'track', Icon: Radio },
  { key: 'scan', Icon: ScanLine },
  { key: 'predict', Icon: Brain },
  { key: 'route', Icon: Route },
  { key: 'measure', Icon: BarChart3 },
];

const roles: { key: Exclude<Role, 'public'>; Icon: LucideIcon }[] = [
  { key: 'importer', Icon: Truck },
  { key: 'warehouse', Icon: Warehouse },
  { key: 'retailer', Icon: Store },
  { key: 'rescue', Icon: HandHeart },
];

export default function LandingPage() {
  const { t } = useTranslation(['landing', 'common']);
  return (
    <Page>
      <SimulatedDataBanner />

      {/* Hero */}
      <section className="grid items-stretch gap-8 lg:grid-cols-2">
        <Card className="relative flex flex-col items-start gap-5 overflow-hidden p-6 sm:p-10">
          <div className="flex w-full items-center gap-4">
            <motion.span
              initial={{ opacity: 0, scale: 0.85, rotate: -6 }}
              animate={{ opacity: 1, scale: 1, rotate: 0 }}
              transition={{ type: 'spring', stiffness: 160, damping: 16, delay: 0.1 }}
              className="flex size-24 items-center justify-center rounded-full bg-peach/60 sm:size-28"
              aria-hidden
            >
              <LogoMark size={80} className="sm:size-24" />
            </motion.span>
          </div>
          <h1 className="text-3xl font-bold leading-tight sm:text-5xl">
            <span className="block">{t('landing:hero.title1')}</span>
            <span className="block text-coral-dark">{t('landing:hero.title2')}</span>
          </h1>
          <p className="text-lg font-medium text-ink">{t('common:tagline')}</p>
          <p className="text-sm text-ink/70">{t('common:motto')}</p>
          <div className="flex flex-wrap gap-2">
            <Link to="/dashboard" className={buttonClass('primary', 'px-5 py-2.5')}>
              <LayoutDashboard size={16} aria-hidden /> {t('landing:cta.dashboard')}
            </Link>
            <Link to="/scan" className={buttonClass('secondary', 'px-5 py-2.5')}>
              <ScanLine size={16} aria-hidden /> {t('landing:cta.scan')}
            </Link>
            <Link to="/stickers" className={buttonClass('ghost', 'px-5 py-2.5 ring-1 ring-peach')}>
              <Printer size={16} aria-hidden /> {t('landing:cta.stickers')}
            </Link>
          </div>
        </Card>
        <DemoQrCard />
      </section>

      {/* Problem in 3 numbers */}
      <section className="mt-14" aria-labelledby="problem-title">
        <h2 id="problem-title" className="text-2xl font-bold sm:text-3xl">{t('landing:problem.title')}</h2>
        <div className="mt-5 grid gap-4 sm:grid-cols-3">
          {stats.map((s, i) => (
            <motion.div
              key={s.key}
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.4 }}
              transition={{ delay: i * 0.1 }}
              className="rounded-2xl bg-white p-6 shadow-soft"
            >
              <p className="font-heading text-5xl font-bold text-burgundy" dir="ltr">{s.value}</p>
              <p className="mt-2 text-ink">{t(`landing:problem.${s.key}.text`)}</p>
              <p className="mt-3 text-xs text-ink/70">
                {t('landing:problem.source')}: {t(`landing:problem.${s.key}.source`)}
              </p>
              {s.verify && <Badge tone="amber" className="mt-2">{t('landing:problem.toVerify')}</Badge>}
            </motion.div>
          ))}
        </div>
        <p className="mt-4 max-w-3xl text-ink/80">{t('landing:problem.heat')}</p>
      </section>

      {/* How it works */}
      <section className="mt-14" aria-labelledby="how-title">
        <h2 id="how-title" className="text-2xl font-bold sm:text-3xl">{t('landing:how.title')}</h2>
        <ol className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {steps.map(({ key, Icon }, i) => (
            <motion.li
              key={key}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.3 }}
              transition={{ delay: i * 0.12, type: 'spring', stiffness: 220, damping: 22 }}
              className="relative rounded-2xl bg-white p-5 shadow-soft"
            >
              <div className="flex items-center gap-3">
                <motion.span
                  initial={{ scale: 0.6 }}
                  whileInView={{ scale: 1 }}
                  viewport={{ once: true }}
                  transition={{ delay: 0.15 + i * 0.12, type: 'spring', stiffness: 400, damping: 14 }}
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-peach text-burgundy"
                >
                  <Icon size={22} aria-hidden />
                </motion.span>
                <span className="text-xs font-semibold text-ink/70">{i + 1} / 5</span>
              </div>
              <h3 className="mt-3 text-lg font-bold">{t(`landing:how.${key}.title`)}</h3>
              <p className="mt-1 text-sm text-ink/75">{t(`landing:how.${key}.body`)}</p>
            </motion.li>
          ))}
        </ol>
        <Link to="/foods" className="mt-6 inline-flex items-center gap-1 text-sm font-semibold text-coral-dark hover:underline">
          {t('landing:foods.cta')} <ArrowRight size={14} className="rtl:rotate-180" aria-hidden />
        </Link>
      </section>

      {/* Roles */}
      <section className="mt-14" aria-labelledby="roles-title">
        <h2 id="roles-title" className="text-2xl font-bold sm:text-3xl">{t('landing:roles.title')}</h2>
        <p className="mt-1 text-sm text-ink/70">{t('landing:roles.subtitle')}</p>
        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {roles.map(({ key, Icon }) => <RoleCard key={key} role={key} Icon={Icon} />)}
        </div>
      </section>

      {/* Closing CTA */}
      <section className="mt-14 flex flex-col items-start gap-4 rounded-2xl bg-burgundy p-6 text-white sm:flex-row sm:items-center sm:p-8">
        <p className="flex-1 font-heading text-xl font-bold text-white sm:text-2xl">{t('common:tagline')}</p>
        <Link to="/dashboard" className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-2.5 text-sm font-semibold text-burgundy hover:bg-peach">
          {t('landing:cta.dashboard')} <ArrowRight size={16} className="rtl:rotate-180" aria-hidden />
        </Link>
      </section>
    </Page>
  );
}

function RoleCard({ role, Icon }: { role: Exclude<Role, 'public'>; Icon: LucideIcon }) {
  const { t } = useTranslation(['landing', 'common']);
  const setRole = useStore((s) => s.setRole);
  const navigate = useNavigate();
  return (
    <button
      type="button"
      onClick={() => { setRole(role); navigate('/dashboard'); }}
      className="group flex h-full flex-col items-start rounded-2xl bg-white p-5 text-start shadow-soft transition-transform hover:-translate-y-0.5 motion-reduce:transition-none motion-reduce:hover:translate-y-0"
    >
      <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-coral/15 text-coral-dark"><Icon size={22} aria-hidden /></span>
      <span className="mt-3 font-heading text-lg font-bold text-burgundy">{t(`common:role.${role}`)}</span>
      <span className="mt-1 flex-1 text-sm text-ink/75">{t(`landing:roles.${role}`)}</span>
      <span className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-coral-dark group-hover:underline">
        {t('landing:roles.open')} <ArrowRight size={14} className="rtl:rotate-180" aria-hidden />
      </span>
    </button>
  );
}

/** Live demo QR for the chicken example, with the engine's current answer for Retailers A/B/C. */
function DemoQrCard() {
  const { t, i18n } = useTranslation(['landing', 'passport']);
  const f = useFormat();
  const range = useRangeText();
  const d = usePassport(getBatch(DEMO_BATCH_ID));
  const [svg, setSvg] = useState('');
  const path = d ? digitalLinkPath(d.batch.gtin, d.batch.lot) : '/';
  useEffect(() => {
    let alive = true;
    QRCode.toString(`${window.location.origin}${path}`, { type: 'svg', margin: 1, errorCorrectionLevel: 'M', color: { dark: '#2A1A1F', light: '#FFFFFF' } })
      .then((s) => { if (alive) setSvg(s); })
      .catch(() => { /* QR is decorative; the link below still works */ });
    return () => { alive = false; };
  }, [path]);
  if (!d) return null;
  const lang = i18n.language === 'ar' ? 'ar' : 'en';
  const options = [d.routing.recommended, ...d.routing.alternatives];

  return (
    <Card className="flex h-full flex-col p-6 sm:p-10" data-testid="demo-qr-card">
      <p className="text-xs font-semibold uppercase tracking-wide text-coral-dark">{t('landing:demo.kicker')}</p>
      <div className="mt-4 flex items-center gap-5">
        <Link to={path} aria-label={t('landing:demo.open')} className="block w-36 shrink-0 rounded-xl ring-1 ring-peach sm:w-48">
          {svg ? (
            <span className="block [&>svg]:h-auto [&>svg]:w-full" dangerouslySetInnerHTML={{ __html: svg }} />
          ) : (
            <span className="block aspect-square animate-pulse rounded-xl bg-peach/50 motion-reduce:animate-none" />
          )}
        </Link>
        <div className="min-w-0">
          <p className="font-heading text-2xl font-bold text-burgundy">{d.product.name[lang]}</p>
          <p className="font-mono text-xs text-ink/70" dir="ltr">{d.batch.id}</p>
          <div className="mt-2"><FreshnessBadge label={d.shelfLife.label} /></div>
          <p className="mt-3 text-base text-ink">{t('passport:hero.daysLeft')}: <strong>{range(d.shelfLife.p10, d.shelfLife.p90)}</strong></p>
        </div>
      </div>
      <ul className="mb-6 mt-6 space-y-2 text-sm" aria-label={t('landing:demo.shops')}>
        {EXAMPLE_SHOPS.map((id) => {
          const dest = d.destinations.find((x) => x.id === id);
          const o = options.find((x) => x.destinationId === id);
          if (!dest) return null;
          const ok = !!o?.feasible;
          const rec = d.routing.recommended.destinationId === id;
          return (
            <li key={id} className={`flex items-center gap-2 rounded-xl px-4 py-3 ${rec ? 'bg-coral/10 ring-1 ring-coral' : 'bg-cream'}`}>
              {ok ? <CheckCircle2 size={16} className="shrink-0 text-fresh-green-ink" aria-hidden /> : <XCircle size={16} className="shrink-0 text-fresh-red" aria-hidden />}
              <span className="font-semibold">{dest.name[lang]}</span>
              <span className="text-xs text-ink/70">{t('landing:demo.needs', { days: f.n1(dest.minDaysOnArrival) })}</span>
              <span className="ms-auto text-xs font-semibold">
                {rec ? t('landing:demo.recommended') : ok ? t('landing:demo.possible') : t('landing:demo.rejected')}
              </span>
            </li>
          );
        })}
      </ul>
      <Link to={path} className={buttonClass('primary', 'mt-auto w-full py-3')}>
        {t('landing:demo.open')} <ArrowRight size={16} className="rtl:rotate-180" aria-hidden />
      </Link>
      <p className="mt-2 text-center text-xs text-ink/70">{t('landing:demo.hint')}</p>
    </Card>
  );
}
