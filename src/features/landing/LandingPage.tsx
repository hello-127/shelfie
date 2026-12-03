import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { buttonClass, Card, Logo, Page, SimulatedDataBanner } from '../../components/ui';

export default function LandingPage() {
  const { t } = useTranslation(['landing', 'common']);
  return (
    <Page>
      <SimulatedDataBanner />
      <Card className="flex flex-col items-start gap-5 p-10">
        <Logo size={56} />
        <h1 className="text-4xl font-bold">{t('landing:hero.title')}</h1>
        <p className="text-ink/70">{t('common:motto')}</p>
        <Link to="/dashboard" className={buttonClass()}>{t('landing:hero.cta')}</Link>
      </Card>
    </Page>
  );
}
