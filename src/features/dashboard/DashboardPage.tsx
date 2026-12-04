// Role-based dashboard.
import { motion } from 'framer-motion';
import { ScanLine } from 'lucide-react';
import { Link } from 'react-router-dom';
import { EmptyState, Page, SimulatedDataBanner, buttonClass, listVariants } from '../../components/ui';
import { useStore } from '../../state/store';
import { useDashT } from './format';
import { ImporterView } from './views/ImporterView';
import { RescueView } from './views/RescueView';
import { RetailerView } from './views/RetailerView';
import { SupplierView } from './views/SupplierView';
import { WarehouseView } from './views/WarehouseView';

export default function DashboardPage() {
  const { t } = useDashT();
  const role = useStore((s) => s.role);

  return (
    <Page>
      {/* The role is chosen once, in the header ("Viewing as"). */}
      <div className="mb-4">
        <h1 className="text-3xl font-bold">{t('title')} · {t(`common:role.${role}`)}</h1>
        <p className="mt-1 text-sm text-ink/70">{t(`roleIntro.${role}`)}</p>
      </div>
      <SimulatedDataBanner />
      <motion.div key={role} variants={listVariants} initial="initial" animate="animate">
        {role === 'supplier' && <SupplierView />}
        {role === 'importer' && <ImporterView />}
        {role === 'warehouse' && <WarehouseView />}
        {role === 'retailer' && <RetailerView />}
        {role === 'rescue' && <RescueView />}
        {role === 'public' && (
          <EmptyState
            icon={<ScanLine size={36} />}
            title={t('public.title')}
            body={t('public.body')}
            action={<Link to="/scan" className={buttonClass()}>{t('public.cta')}</Link>}
          />
        )}
      </motion.div>
    </Page>
  );
}
