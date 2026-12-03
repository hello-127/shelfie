import { motion } from 'framer-motion';
import type { ReactNode } from 'react';
import { listVariants, pageVariants } from './motion';

/** Page wrapper: fade/slide transition + staggered children (wrap cards in <Card>). */
export function Page({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <motion.main variants={pageVariants} initial="initial" animate="animate" exit="exit" className={`mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 ${className}`}>
      <motion.div variants={listVariants} initial="initial" animate="animate">{children}</motion.div>
    </motion.main>
  );
}
