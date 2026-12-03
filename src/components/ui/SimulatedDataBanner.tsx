import { FlaskConical } from 'lucide-react';
import { useTranslation } from 'react-i18next';

export function SimulatedDataBanner() {
  const { t } = useTranslation();
  return (
    <div role="note" className="mb-6 flex items-start gap-3 rounded-2xl bg-amber/15 px-4 py-3 text-sm text-ink">
      <FlaskConical size={18} className="mt-0.5 shrink-0 text-amber" aria-hidden />
      <p><strong className="font-semibold">{t('simulated.title')}.</strong> {t('simulated.body')}</p>
    </div>
  );
}
