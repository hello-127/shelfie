import { useTranslation } from 'react-i18next';
import { StubPage } from '../../components/layout/StubPage';

export default function ImpactPage() {
  const { t } = useTranslation();
  return <StubPage title={t('pages.impact')} />;
}
