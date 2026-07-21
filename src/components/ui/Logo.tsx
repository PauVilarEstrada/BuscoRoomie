import { Link } from "react-router-dom";

/**
 * Logo oficial (public/logo.png). `compact` muestra solo la marca (favicon.png).
 *
 * Los PNG son negros sobre transparente. Para que se vean en modo oscuro, en ese
 * tema los invertimos a blanco con un filtro CSS (dark:invert). Así no hace falta
 * mantener dos versiones del archivo.
 */
export default function Logo({ to = "/", compact = false }: { to?: string; compact?: boolean }) {
  return (
    <Link to={to} className="flex items-center" aria-label="BuscoRoomie">
      <img
        src={compact ? "/favicon.png" : "/logo.png"}
        alt="BuscoRoomie"
        className={
          (compact ? "h-9 w-9" : "h-8 w-auto") +
          " object-contain dark:invert"
        }
      />
    </Link>
  );
}
