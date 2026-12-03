// Route map + app shell. Owner: chat 1 (others may ADD routes, not restructure).
import { AnimatePresence, MotionConfig } from 'framer-motion';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Route, Routes, useLocation } from 'react-router-dom';
import { Footer } from './components/layout/Footer';
import { Header } from './components/layout/Header';
import { StubPage } from './components/layout/StubPage';
import DashboardPage from './features/dashboard/DashboardPage';
import ImpactPage from './features/dashboard/ImpactPage'; // built by chat 3
import LandingPage from './features/landing/LandingPage';
import PassportPage from './features/passport/PassportPage';
import ScanPage from './features/scan/ScanPage';
import StickersPage from './features/stickers/StickersPage';
import { applyLanguage } from './i18n';
import { useStore } from './state/store';

function NotFound() {
  const { t } = useTranslation();
  return <StubPage title={t('notFound')} />;
}

export default function App() {
  const location = useLocation();
  const language = useStore((s) => s.language);
  useEffect(() => applyLanguage(language), [language]);

  return (
    <MotionConfig reducedMotion="user">
      <div className="flex min-h-screen flex-col">
        <Header />
        <AnimatePresence mode="wait">
          <Routes location={location} key={location.pathname}>
            <Route path="/" element={<LandingPage />} />
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/01/:gtin/10/:batch" element={<PassportPage />} />
            <Route path="/p/:batchId" element={<PassportPage />} />
            <Route path="/scan" element={<ScanPage />} />
            <Route path="/stickers" element={<StickersPage />} />
            <Route path="/impact" element={<ImpactPage />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </AnimatePresence>
        <Footer />
      </div>
    </MotionConfig>
  );
}
