// /scan: rear-camera QR scanner (html5-qrcode, lazy-loaded) with manual fallback. Owner: chat 4.
import { AnimatePresence, motion } from 'framer-motion';
import { Camera, CameraOff, CheckCircle2, Keyboard, Loader2, ScanLine } from 'lucide-react';
import { type FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { Button, Card, Page, SimulatedDataBanner } from '../../components/ui';
import { batches } from '../../data';
import { scanToPath } from './parseScan';

type CamState = 'idle' | 'starting' | 'scanning' | 'denied' | 'unavailable' | 'insecure' | 'success';
type Scanner = { stop: () => Promise<void>; clear: () => void; isScanning: boolean };

const REGION_ID = 'shelfie-qr-region';

export default function ScanPage() {
  const { t } = useTranslation('passport');
  const navigate = useNavigate();
  const [cam, setCam] = useState<CamState>('idle');
  const [manual, setManual] = useState('');
  const [error, setError] = useState<string | null>(null);
  const scanner = useRef<Scanner | null>(null);
  const handled = useRef(false);

  const stop = useCallback(async () => {
    const s = scanner.current;
    scanner.current = null;
    if (!s) return;
    try { if (s.isScanning) await s.stop(); s.clear(); } catch { /* already stopped */ }
  }, []);

  const go = useCallback((path: string) => {
    handled.current = true;
    setCam('success');
    void stop();
    window.setTimeout(() => navigate(path), 450);
  }, [navigate, stop]);

  const start = useCallback(async () => {
    setError(null);
    if (!window.isSecureContext) { setCam('insecure'); return; }
    if (!navigator.mediaDevices?.getUserMedia) { setCam('unavailable'); return; }
    setCam('starting');
    handled.current = false;
    try {
      const { Html5Qrcode } = await import('html5-qrcode');
      await stop();
      const qr = new Html5Qrcode(REGION_ID, { verbose: false });
      scanner.current = qr;
      await qr.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: (w: number, h: number) => { const s = Math.floor(Math.min(w, h) * 0.7); return { width: s, height: s }; } },
        (text) => {
          if (handled.current) return;
          const path = scanToPath(text);
          if (path) go(path);
          else setError(t('scan.unknownCode'));
        },
        () => { /* no code in this frame */ },
      );
      setCam('scanning');
    } catch (e) {
      scanner.current = null;
      const msg = String((e as Error)?.name ?? e) + String((e as Error)?.message ?? '');
      setCam(/NotAllowed|Permission/i.test(msg) ? 'denied' : 'unavailable');
    }
  }, [go, stop, t]);

  useEffect(() => () => { void stop(); }, [stop]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const path = scanToPath(manual);
    if (path) go(path);
    else setError(t('scan.notFound', { id: manual }));
  };

  const problem = cam === 'denied' || cam === 'unavailable' || cam === 'insecure';

  return (
    <Page className="max-w-xl px-3 py-4 sm:py-8">
      <SimulatedDataBanner />
      <h1 className="mb-1 text-3xl font-bold">{t('common:pages.scan')}</h1>
      <p className="mb-5 text-sm text-ink/70">{t('scan.intro')}</p>

      <Card className="overflow-hidden p-0">
        <div className="relative aspect-square w-full bg-ink">
          <div id={REGION_ID} className="h-full w-full [&_video]:h-full! [&_video]:w-full! [&_video]:object-cover" />
          {cam !== 'scanning' && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 p-6 text-center text-white">
              {cam === 'idle' && (
                <>
                  <ScanLine size={56} className="text-coral" aria-hidden />
                  <Button onClick={() => void start()} className="px-6 py-3 text-base" data-testid="start-camera">
                    <Camera size={18} aria-hidden /> {t('scan.start')}
                  </Button>
                  <p className="text-xs text-white/70">{t('scan.permissionHint')}</p>
                </>
              )}
              {cam === 'starting' && <Loader2 size={40} className="animate-spin motion-reduce:animate-none" aria-label={t('scan.starting')} />}
              {problem && (
                <>
                  <CameraOff size={48} className="text-amber" aria-hidden />
                  <p className="font-semibold">{t(`scan.${cam}`)}</p>
                  <p className="text-sm text-white/75">{t('scan.useManual')}</p>
                  {cam !== 'insecure' && <Button variant="secondary" onClick={() => void start()}>{t('scan.retry')}</Button>}
                </>
              )}
            </div>
          )}
          {cam === 'scanning' && (
            <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-ink/60 px-4 py-2 text-center text-sm text-white">{t('scan.aim')}</div>
          )}
          <AnimatePresence>
            {cam === 'success' && (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-fresh-green/95 text-white">
                <motion.span initial={{ scale: 0.3 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 400, damping: 15 }}>
                  <CheckCircle2 size={72} aria-hidden />
                </motion.span>
                <p className="font-heading text-xl font-bold" role="status">{t('scan.found')}</p>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
        {cam === 'scanning' && (
          <div className="p-3 text-center">
            <Button variant="ghost" onClick={() => { void stop(); setCam('idle'); }}>{t('scan.stop')}</Button>
          </div>
        )}
      </Card>

      <Card className="mt-4">
        <form onSubmit={submit}>
          <label htmlFor="manual-id" className="flex items-center gap-2 font-semibold">
            <Keyboard size={18} className="text-coral-dark" aria-hidden /> {t('scan.manualLabel')}
          </label>
          <div className="mt-3 flex gap-2">
            <input
              id="manual-id"
              list="batch-ids"
              value={manual}
              onChange={(e) => { setManual(e.target.value); setError(null); }}
              placeholder="SHF-CHI-001"
              dir="ltr"
              autoCapitalize="characters"
              className="min-w-0 flex-1 rounded-xl border border-peach bg-white px-3 py-2.5 font-mono text-base"
              data-testid="manual-input"
            />
            <datalist id="batch-ids">{batches.map((b) => <option key={b.id} value={b.id} />)}</datalist>
            <Button type="submit" data-testid="manual-submit">{t('scan.open')}</Button>
          </div>
          {error && <p role="alert" className="mt-2 text-sm text-fresh-red">{error}</p>}
          <p className="mt-2 text-xs text-ink/70">{t('scan.manualHint')}</p>
        </form>
      </Card>
    </Page>
  );
}
