import { motion, type HTMLMotionProps } from 'framer-motion';
import { itemVariants } from './motion';

export function Card({ className = '', children, ...rest }: HTMLMotionProps<'div'>) {
  return (
    <motion.div variants={itemVariants} className={`rounded-2xl bg-white p-5 shadow-soft ${className}`} {...rest}>
      {children}
    </motion.div>
  );
}
