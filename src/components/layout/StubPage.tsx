import { useTranslation } from 'react-i18next';
import { Card, Page, SimulatedDataBanner } from '../ui';

/** Temporary page used until the owning chat builds the real one. */
export function StubPage({ title, children }: { title: string; children?: React.ReactNode }) {
  const { t } = useTranslation();
  return (
    <Page>
      <SimulatedDataBanner />
      <h1 className="mb-4 text-3xl font-bold">{title}</h1>
      <Card><p className="text-ink/70">{t('stub')}</p>{children}</Card>
    </Page>
  );
}
