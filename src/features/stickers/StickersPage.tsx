import { useTranslation } from 'react-i18next';
import { StubPage } from '../../components/layout/StubPage';

export default function StickersPage() {
  const { t } = useTranslation();
  return <StubPage title={t('pages.stickers')} />;
}
