// Role-based dashboard. Owner: chat 3.
import { motion } from 'framer-motion';
import { ScanLine } from 'lucide-react';
import { Link } from 'react-router-dom';
import { EmptyState, Page, SimulatedDataBanner, Tabs, buttonClass, listVariants } from '../../components/ui';
import { useStore } from '../../state/store';
import type { Role } from '../../types';
import { useDashT } from './format';
import { ImporterView } from './views/ImporterView';
import { RescueView } from './views/RescueView';
import { RetailerView } from './views/RetailerView';
import { WarehouseView } from './views/WarehouseView';

const ROLES: Role[] = ['importer', 'warehouse', 'retailer', 'rescue'];

export default function DashboardPage() {
  const { t } = useDashT();
  const role = useStore((s) => s.role);
  const setRole = useStore((s) => s.setRole);

  return (
    <Page>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold">{t('title')}</h1>
          <p className="mt-1 text-sm text-ink/70">{t(`roleIntro.${role}`)}</p>
        </div>
        <div className="max-w-full overflow-x-auto">
          <Tabs items={ROLES.map((r) => ({ key: r, label: t(`common:role.${r}`) }))} value={role} onChange={setRole} />
        </div>
      </div>
      <SimulatedDataBanner />
      <motion.div key={role} variants={listVariants} initial="initial" animate="animate">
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
