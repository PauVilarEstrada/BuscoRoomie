import { tx } from "../../lib/tx";
import { useId } from "react";
import { Link } from "react-router";

/** Isotipo de Convivo: dos casas que comparten tejado (SVG propio, sin imágenes). */
export function LogoMark({ className = "h-9 w-9" }: { className?: string }) {
  // Id único por instancia: si varias comparten id y una está oculta, el degradado desaparece.
  const gradient = `cv-g-${useId().replace(/:/g, "")}`; // eslint-disable-line ts-patterns/require-regex-example -- quita los ":" de useId (":r1:" → "r1")
  return (
    <svg viewBox="0 0 40 40" className={className} aria-hidden>
      <defs>
        <linearGradient id={gradient} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#7a72ee" />
          <stop offset="1" stopColor="#4d3dc1" />
        </linearGradient>
      </defs>
      <rect width="40" height="40" rx="11" fill={`url(#${gradient})`} />
      <path d="M9 21.5 20 12l11 9.5" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M13 20v8.5h5.5V24a1.5 1.5 0 0 1 3 0v4.5H27V20" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="29.5" cy="11.5" r="3.2" fill="#ff7b65" />
    </svg>
  );
}

export default function Logo({ to = "/", compact = false }: { to?: string; compact?: boolean }) {
  return (
    <Link to={to} className="flex items-center gap-2.5" aria-label={tx("Convivo, inicio")}>
      <LogoMark className={compact ? "h-9 w-9" : "h-8 w-8"} />
      {!compact && <span className="text-[19px] font-bold tracking-tight text-fg">convivo</span>}
    </Link>
  );
}
