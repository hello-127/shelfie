// Shared by /foods and the passport: one factor = icon + word (+ whether it applies).
import { Droplets, Leaf, Thermometer, Vibrate, type LucideIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Card } from '../../components/ui';
import { categoryForProduct, FACTOR_STATUS, FACTORS, type Factor } from '../../data/foodMatrix';

export const FACTOR_ICON: Record<Factor, LucideIcon> = { temperature: Thermometer, vibration: Vibrate, humidity: Droplets, ethylene: Leaf };

export function FactorChip({ factor, active = true }: { factor: Factor; active?: boolean }) {
  const { t } = useTranslation('common');
  const Icon = FACTOR_ICON[factor];
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ${active ? 'bg-burgundy text-white' : 'bg-cream text-ink/70 line-through decoration-ink/40'}`}
      title={active ? t('factor.applies') : t('factor.notApplies')}
    >
      <Icon size={13} aria-hidden /> {t(`factor.${factor}.name`)}
      <span className="sr-only">: {active ? t('factor.applies') : t('factor.notApplies')}</span>
    </span>
  );
}

/** Passport card: what shortens this product's life (from the team's food matrix). */
export function ProductFactors({ productId }: { productId: string }) {
  const { t, i18n } = useTranslation('common');
  const lang = i18n.language === 'ar' ? 'ar' : 'en';
  const cat = categoryForProduct(productId);
  if (!cat) return null;
  return (
    <Card>
      <h2 className="text-lg font-bold">{t('factor.cardTitle')}</h2>
      <p className="mt-1 text-sm text-ink/70">{t('factor.cardCategory', { category: cat.name[lang] })}</p>
      <ul className="mt-3 flex flex-wrap gap-1.5">
        {FACTORS.filter((f) => cat.factors.includes(f)).map((f) => (
          <li key={f} className="flex items-center gap-1">
            <FactorChip factor={f} />
            {FACTOR_STATUS[f] === 'round2' && <span className="text-xs text-ink/70">({t('factor.round2')})</span>}
          </li>
        ))}
      </ul>
      <p className="mt-3 text-sm text-ink/80">{cat.note[lang]}</p>
      <Link to="/foods" className="mt-2 inline-block text-sm font-semibold text-coral-dark hover:underline">{t('factor.seeAll')}</Link>
    </Card>
  );
}
