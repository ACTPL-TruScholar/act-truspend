import { useId } from 'react';

/*
 * The TruSpend logo. The shield stands for verified identity and trust; the check rising into an
 * arrow is a verified payment reaching its purpose. Source files: docs/assets/truspend-*.svg.
 */

const SHIELD = 'M32 4.5 53 12.2c.9.3 1.5 1.2 1.5 2.2V30c0 13.6-9.2 24.5-21.7 28.9a2.6 2.6 0 0 1-1.6 0C18.7 54.5 9.5 43.6 9.5 30V14.4c0-1 .6-1.9 1.5-2.2Z';
const CHECK = 'm20.5 32.5 8 8L44 25';
const TIP = 'M37.6 24.2 44.6 24.4 44.4 31.4';

/** The mark alone. `onDark` adds a white outline so the navy shield stands out on deep-blue backgrounds. */
export function LogoMark({ size = 28, onDark = false, title }: { size?: number; onDark?: boolean; title?: string }) {
  const gradient = useId();
  const stroke = '#4ade80';
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" role={title ? 'img' : undefined} aria-label={title} aria-hidden={title ? undefined : true}>
      <defs>
        <linearGradient id={gradient} x1="12" y1="6" x2="54" y2="58" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#1e40af" />
          <stop offset="0.55" stopColor="#1e3a8a" />
          <stop offset="1" stopColor="#172554" />
        </linearGradient>
      </defs>
      <path d={SHIELD} fill={`url(#${gradient})`} {...(onDark ? { stroke: '#ffffff', strokeWidth: 2.5, strokeLinejoin: 'round' as const } : {})} />
      <path d={CHECK} fill="none" stroke={stroke} strokeWidth="5.2" strokeLinecap="round" strokeLinejoin="round" />
      <path d={TIP} fill="none" stroke={stroke} strokeWidth="5.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/**
 * Mark plus the TruSpend name, coloured for the current theme (or white on dark backgrounds). `size` sets the
 * text; the mark is drawn 1.3 times larger, because the shield fills only part of its square.
 */
export function Wordmark({ size = 28, onDark = false, suffix }: { size?: number; onDark?: boolean; suffix?: string }) {
  return (
    <span className={`wordmark ${onDark ? 'on-dark' : ''}`} style={{ fontSize: size * 0.68 }}>
      <LogoMark size={Math.round(size * 1.3)} onDark={onDark} />
      <span className="wordmark-name">
        <span className="tru">Tru</span>
        <span className="spend">Spend</span>
      </span>
      {suffix && <small className="wordmark-suffix">{suffix}</small>}
    </span>
  );
}
