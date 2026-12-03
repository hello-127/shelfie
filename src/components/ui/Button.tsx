import type { ButtonHTMLAttributes } from 'react';

type Variant = 'primary' | 'secondary' | 'ghost';
const styles: Record<Variant, string> = {
  primary: 'bg-coral-dark text-white hover:bg-coral-deep',
  secondary: 'bg-peach text-burgundy hover:bg-peach/70',
  ghost: 'bg-transparent text-burgundy hover:bg-peach/50',
};

/** Button classes, for styling a <Link> as a button without nesting interactive elements. */
export const buttonClass = (variant: Variant = 'primary', className = '') =>
  `inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition-colors disabled:opacity-50 ${styles[variant]} ${className}`;

export function Button({ variant = 'primary', className = '', ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return (
    <button
      className={buttonClass(variant, className)}
      {...rest}
    />
  );
}
