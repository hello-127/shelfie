import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router-dom';
import { StubPage } from '../../components/layout/StubPage';
import { getBatch, getBatchByGs1 } from '../../data';

/** Handles both /01/:gtin/10/:batch (GS1 Digital Link) and /p/:batchId. */
export default function PassportPage() {
  const { t } = useTranslation();
  const { gtin, batch, batchId } = useParams();
  const found = batchId ? getBatch(batchId) : gtin && batch ? getBatchByGs1(gtin, batch) : undefined;
  return (
    <StubPage title={t('pages.passport')}>
      <p className="mt-2 font-mono text-sm" data-testid="passport-id">{found ? `${found.id} · GTIN ${found.gtin} · LOT ${found.lot}` : `${gtin ?? ''} ${batch ?? batchId ?? ''} - not found`}</p>
    </StubPage>
  );
}
