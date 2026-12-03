// PLACEHOLDER - replace with final logo. Swap only this file and public/favicon.svg.
interface LogoProps { size?: number; showWordmark?: boolean; className?: string }

export function LogoMark({ size = 32 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" role="img" aria-label="Shelfie">
      <rect width="64" height="64" rx="16" fill="#E4572E" />
      <text x="32" y="45" textAnchor="middle" fontFamily="Outfit, Arial, sans-serif" fontSize="38" fontWeight="800" fill="#FFFFFF">S</text>
    </svg>
  );
}

export function Logo({ size = 32, showWordmark = true, className = '' }: LogoProps) {
  return (
    <span className={`inline-flex items-center gap-2 ${className}`} dir="ltr">
      <LogoMark size={size} />
      {showWordmark && (
        <span style={{ fontFamily: 'Outfit, sans-serif', fontSize: size * 0.72 }} className="font-bold tracking-tight text-burgundy">
          Shelfie
        </span>
      )}
    </span>
  );
}
