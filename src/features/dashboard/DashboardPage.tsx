import { useTranslation } from 'react-i18next';
import { StubPage } from '../../components/layout/StubPage';
import { FreshnessBadge } from '../../components/ui';

export default function DashboardPage() {
  const { t } = useTranslation();
  return (
    <StubPage title={t('pages.dashboard')}>
      <div className="mt-4 flex gap-2"><FreshnessBadge label="green" /><FreshnessBadge label="yellow" /><FreshnessBadge label="red" /></div>
    </StubPage>
  );
}
