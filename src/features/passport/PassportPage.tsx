// Shelfie Passport: /01/:gtin/10/:batch (GS1 Digital Link) and /p/:batchId.
import { ScanLine, SearchX } from 'lucide-react';
import { useEffect, useMemo, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router-dom';
import { buttonClass, EmptyState, Page, SimulatedDataBanner } from '../../components/ui';
import { useStore } from '../../state/store';
import type { Role } from '../../types';
import { ProductFactors } from '../foods/FactorChip';
import { StorageCheck } from './StorageCheck';
import { HeatSpikeDemo } from './HeatSpikeDemo';
import { InsightsSection } from './Insights';
import { Hero, StageCard, Timeline, TripSummary } from './QuickView';
import { RescuePanel, RetailerPanel, WarehousePanel } from './RolePanels';
import { resolveBatch, usePassport } from './usePassport';

/** Where a scan by each role is logged (place codes, translated in the UI). */
export const rolePlace: Record<Role, string> = {
  supplier: 'origin',
  importer: 'importer_office',
  warehouse: 'warehouse_a',
  retailer: 'shop',
  rescue: 'rescue_partner',
  public: 'consumer',
};

const sections: Record<Role, { ids: boolean; mini: boolean; summary: boolean; stage: boolean; timeline: boolean; insights: boolean }> = {
  public: { ids: false, mini: false, summary: false, stage: false, timeline: false, insights: false },
  supplier: { ids: true, mini: true, summary: true, stage: true, timeline: true, insights: false },
  warehouse: { ids: true, mini: true, summary: true, stage: true, timeline: true, insights: false },
  retailer: { ids: true, mini: true, summary: true, stage: false, timeline: false, insights: false },
  rescue: { ids: true, mini: false, summary: true, stage: false, timeline: false, insights: false },
  importer: { ids: true, mini: true, summary: true, stage: true, timeline: true, insights: true },
};

export default function PassportPage() {
  const { t } = useTranslation('passport');
  const params = useParams();
  const batch = useMemo(() => resolveBatch(params), [params]);
  const d = usePassport(batch);
  const role = useStore((s) => s.role);
  const addScanEvent = useStore((s) => s.addScanEvent);
  const allScans = useStore((s) => s.scanEvents);
  const scans = useMemo(() => allScans.filter((s) => s.batchId === batch?.id), [allScans, batch?.id]);

  // Each open of the passport logs one scan event (guarded against StrictMode double effects).
  const logged = useRef<string | null>(null);
  useEffect(() => {
    if (!batch) return;
    const key = `${batch.id}|${role}`;
    if (logged.current === key) return;
    logged.current = key;
    addScanEvent({ batchId: batch.id, role, place: rolePlace[role], time: new Date().toISOString() });
  }, [batch, role, addScanEvent]);

  if (!d) {
    return (
      <Page className="max-w-xl">
        <SimulatedDataBanner />
        <EmptyState
          icon={<SearchX size={36} />}
          title={t('notFound.title')}
          body={t('notFound.body', { id: params.batchId ?? params.batch ?? '' })}
          action={<Link to="/scan" className={buttonClass()}><ScanLine size={16} aria-hidden />{t('notFound.scan')}</Link>}
        />
      </Page>
    );
  }

  const show = sections[role];
  return (
    <Page className="max-w-2xl px-3 py-4 sm:py-8">
      <SimulatedDataBanner />
      <div className="space-y-4">
        <Hero d={d} showIds={show.ids} />
        {role === 'importer' && <HeatSpikeDemo d={d} />}
        {role === 'warehouse' && <WarehousePanel d={d} place={rolePlace.warehouse} />}
        {role === 'retailer' && <RetailerPanel d={d} />}
        {role === 'rescue' && <RescuePanel d={d} />}
        {show.summary && <TripSummary d={d} showChart={show.mini} />}
        {show.stage && <StageCard d={d} />}
        {show.timeline && <Timeline d={d} scans={scans} />}
        {show.insights && <InsightsSection d={d} />}
        {role !== 'public' && <StorageCheck d={d} />}
        <ProductFactors productId={d.product.id} />
        {role === 'public' && (
          <p className="px-2 text-center text-xs text-ink/70">{t('public.note')}</p>
        )}
      </div>
    </Page>
  );
}
