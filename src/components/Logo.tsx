interface LogoProps {
  light?: boolean;
  compact?: boolean;
}

export function Logo({ light = false, compact = false }: LogoProps) {
  return (
    <span className={`logo ${light ? 'logo-light' : ''}`} aria-label="Lume PDF">
      <svg className="logo-mark" viewBox="0 0 36 36" aria-hidden="true">
        <rect width="36" height="36" rx="10" className="logo-tile" />
        <path d="M10.5 8.5h5.2v14h9.8v5H10.5v-19Z" className="logo-l" />
        <circle cx="24.7" cy="11.8" r="4" className="logo-dot" />
      </svg>
      {!compact && (
        <span className="logo-word">
          lume<span className="logo-dot-text">.</span>
        </span>
      )}
    </span>
  );
}
