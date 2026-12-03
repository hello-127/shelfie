import { useTranslation } from 'react-i18next';

export function Footer() {
  const { t } = useTranslation();
  return <footer className="mt-auto border-t border-peach/70 py-6 text-center text-xs text-ink/60">{t('footer')}</footer>;
}
