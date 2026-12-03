import type { Variants } from 'framer-motion';
// Framer Motion honours prefers-reduced-motion via <MotionConfig reducedMotion="user"> in App.
export const pageVariants: Variants = {
  initial: { opacity: 0, y: 8 },
  animate: { opacity: 1, y: 0, transition: { duration: 0.25, ease: 'easeOut' } },
  exit: { opacity: 0, y: -8, transition: { duration: 0.15 } },
};
export const listVariants: Variants = { animate: { transition: { staggerChildren: 0.06 } } };
export const itemVariants: Variants = {
  initial: { opacity: 0, y: 10 },
  animate: { opacity: 1, y: 0, transition: { duration: 0.25 } },
};
