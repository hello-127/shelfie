// Route map + app shell. Owner: chat 1 (others may ADD routes, not restructure).
import { AnimatePresence, MotionConfig } from 'framer-motion';
import { lazy, Suspense, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, Route, Routes, useLocation } from 'react-router-dom';
import { Footer } from './components/layout/Footer';
import { Header } from './components/layout/Header';
import { buttonClass, EmptyState, Page, PageLoading, SimulatedDataBanner } from './components/ui';
import LandingPage from './features/landing/LandingPage';
// Lazy routes keep Recharts, the QR scanner and the dashboard out of the landing bundle.
const DashboardPage = lazy(() => import('./features/dashboard/DashboardPage'));
const ImpactPage = lazy(() => import('./features/dashboard/ImpactPage')); // built by chat 3
const PassportPage = lazy(() => import('./features/passport/PassportPage'));
const ScanPage = lazy(() => import('./features/scan/ScanPage'));
const FoodsPage = lazy(() => import('./features/foods/FoodsPage'));
const StickersPage = lazy(() => import('./features/stickers/StickersPage'));
import { applyLanguage } from './i18n';
import { useStore } from './state/store';

function NotFound() {
  const { t } = useTranslation();
  return (
    <Page className="max-w-xl">
      <SimulatedDataBanner />
      <EmptyState title={t('notFound')} body={t('notFoundBody')} action={<Link to="/" className={buttonClass()}>{t('nav.home')}</Link>} />
    </Page>
  );
}

export default function App() {
  const location = useLocation();
  const language = useStore((s) => s.language);
  useEffect(() => applyLanguage(language), [language]);

  return (
    <MotionConfig reducedMotion="user">
      <div className="flex min-h-screen flex-col">
        <Header />
        <Suspense fallback={<PageLoading />}>
        <AnimatePresence mode="wait">
          <Routes location={location} key={location.pathname}>
            <Route path="/" element={<LandingPage />} />
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/01/:gtin/10/:batch" element={<PassportPage />} />
            <Route path="/p/:batchId" element={<PassportPage />} />
            <Route path="/scan" element={<ScanPage />} />
            <Route path="/stickers" element={<StickersPage />} />
            <Route path="/impact" element={<ImpactPage />} />
            <Route path="/foods" element={<FoodsPage />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </AnimatePresence>
        </Suspense>
        <Footer />
      </div>
    </MotionConfig>
  );
}
