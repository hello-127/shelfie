import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangle, Info, X } from 'lucide-react';
import { useEffect, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

/** Bottom toast (polite live region). Closes on the X, on Escape, or after `autoHideMs`. */
export function Toast({ open, onClose, title, children, tone = 'warning', autoHideMs = 12000 }: {
  open: boolean; onClose: () => void; title: string; children?: ReactNode; tone?: 'warning' | 'info'; autoHideMs?: number;
}) {
  const { t } = useTranslation();
  useEffect(() => {
    if (!open) return;
    const id = window.setTimeout(onClose, autoHideMs);
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => { window.clearTimeout(id); window.removeEventListener('keydown', onKey); };
  }, [open, onClose, autoHideMs]);
  const Icon = tone === 'warning' ? AlertTriangle : Info;
  return (
    <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-4 z-50 flex justify-center px-3">
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ y: 40, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 40, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 320, damping: 26 }}
            className="pointer-events-auto flex w-full max-w-md items-start gap-3 rounded-2xl bg-burgundy px-4 py-3 text-white shadow-soft"
            data-testid="toast"
          >
            <Icon size={20} className="mt-0.5 shrink-0 text-amber" aria-hidden />
            <div className="min-w-0 flex-1 text-sm">
              <p className="font-semibold">{title}</p>
              {children && <div className="mt-1 space-y-1 text-white/90">{children}</div>}
            </div>
            <button type="button" onClick={onClose} aria-label={t('close')} className="rounded-lg p-1 text-white/80 hover:bg-white/10 hover:text-white">
              <X size={18} aria-hidden />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
