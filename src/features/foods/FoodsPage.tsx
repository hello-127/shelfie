// /foods: "What Shelfie watches" - Team Sigma's fresh-food shelf-life matrix (10 categories x 4 factors).
import { motion } from 'framer-motion';
import { Thermometer } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Badge, Card, Page, SimulatedDataBanner } from '../../components/ui';
import { getProduct } from '../../data';
import { FACTOR_STATUS, FACTORS, foodMatrix } from '../../data/foodMatrix';
import { FACTOR_ICON, FactorChip } from './FactorChip';

export default function FoodsPage() {
  const { t, i18n } = useTranslation(['landing', 'common']);
  const lang = i18n.language === 'ar' ? 'ar' : 'en';
  return (
    <Page>
      <SimulatedDataBanner />
      <h1 className="text-3xl font-bold">{t('landing:foods.title')}</h1>
      <p className="mt-2 max-w-3xl text-ink/80">{t('landing:foods.intro')}</p>

      {/* The 4 factors */}
      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {FACTORS.map((f, i) => {
          const Icon = FACTOR_ICON[f];
          const live = FACTOR_STATUS[f] === 'live';
          return (
            <motion.div key={f} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.08 }} className="rounded-2xl bg-white p-5 shadow-soft">
              <div className="flex items-center justify-between gap-2">
                <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-peach text-burgundy"><Icon size={20} aria-hidden /></span>
                <Badge tone={live ? 'coral' : 'amber'}>{live ? t('common:factor.live') : t('common:factor.round2')}</Badge>
              </div>
              <h2 className="mt-3 text-lg font-bold">{t(`common:factor.${f}.name`)}</h2>
              <p className="mt-1 text-sm text-ink/75">{t(`common:factor.${f}.body`)}</p>
              <p className="mt-2 text-xs text-ink/70">{t(`common:factor.${f}.sensor`)}</p>
            </motion.div>
          );
        })}
      </div>

      {/* The matrix */}
      <h2 className="mt-10 text-2xl font-bold">{t('landing:foods.matrixTitle')}</h2>
      <p className="mt-1 text-sm text-ink/70">{t('landing:foods.matrixNote')}</p>
      <div className="mt-4 grid gap-4 md:grid-cols-2">
        {foodMatrix.map((c) => (
          <Card key={c.id} className="flex flex-col" data-testid={`food-${c.id}`}>
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h3 className="text-lg font-bold">{c.name[lang]}</h3>
                <p className="text-sm text-ink/70">{c.examples[lang]}</p>
              </div>
              {c.productIds.map((id) => {
                const p = getProduct(id);
                return p ? <Badge key={id} tone="coral">{t('landing:foods.inDemo', { product: p.name[lang] })}</Badge> : null;
              })}
            </div>
            <div className="mt-3 flex items-start gap-2 text-sm">
              <Thermometer size={16} className="mt-0.5 shrink-0 text-coral-dark" aria-hidden />
              <div>
                <span className="font-semibold">{t('landing:foods.ideal')}: </span>
                {c.idealTemp.map((x) => <span key={x.en} className="block">{x[lang]}</span>)}
              </div>
            </div>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {FACTORS.map((f) => <FactorChip key={f} factor={f} active={c.factors.includes(f)} />)}
            </div>
            <p className="mt-3 text-sm text-ink/80">{c.note[lang]}</p>
          </Card>
        ))}
      </div>
      <p className="mt-6 text-sm text-ink/70">
        {t('landing:foods.source')} <Link to="/dashboard" className="font-semibold text-coral-dark hover:underline">{t('landing:cta.dashboard')}</Link>
      </p>
    </Page>
  );
}
