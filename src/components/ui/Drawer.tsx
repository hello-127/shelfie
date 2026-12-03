import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';
import { useEffect, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

/** Side drawer that opens from the inline-end edge (right in LTR, left in RTL). */
export function Drawer({ open, onClose, title, children }: { open: boolean; onClose: () => void; title?: string; children: ReactNode }) {
  const { t, i18n } = useTranslation();
  const rtl = i18n.dir() === 'rtl';
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div className="fixed inset-0 z-40 bg-ink/30" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />
          <motion.aside
            role="dialog"
            aria-modal="true"
            aria-label={title}
            className="fixed inset-y-0 end-0 z-50 w-full max-w-md overflow-y-auto bg-cream p-6 shadow-soft"
            initial={{ x: rtl ? '-100%' : '100%' }}
            animate={{ x: 0 }}
            exit={{ x: rtl ? '-100%' : '100%' }}
            transition={{ type: 'tween', duration: 0.25 }}
          >
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-xl font-bold">{title}</h3>
              <button onClick={onClose} aria-label={t('close')} className="rounded-lg p-1 hover:bg-peach/60"><X size={20} /></button>
            </div>
            {children}
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
