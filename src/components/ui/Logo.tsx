// Shelfie logo: the brand mark (S-ribbon, box on a shelf, scan brackets) + "Shelfie" wordmark in Manrope, burgundy.
// Swap the logo = edit only this file, public/brand/*, and the favicons.
interface LogoProps { size?: number; showWordmark?: boolean; className?: string }

export function LogoMark({ size = 32, className = '' }: { size?: number; className?: string }) {
  const src = size > 96 ? '/brand/shelfie-mark-512.webp' : size > 48 ? '/brand/shelfie-mark-192.webp' : '/brand/shelfie-mark-96.webp';
  return <img src={src} width={size} height={size} alt="Shelfie" className={`shrink-0 select-none ${className}`} draggable={false} decoding="async" />;
}

export function Logo({ size = 32, showWordmark = true, className = '' }: LogoProps) {
  return (
    <span className={`inline-flex items-center gap-2 ${className}`} dir="ltr">
      <LogoMark size={size} />
      {showWordmark && (
        <span style={{ fontFamily: 'Manrope, sans-serif', fontSize: size * 0.72 }} className="font-extrabold tracking-tight text-burgundy">
          Shelfie
        </span>
      )}
    </span>
  );
}
