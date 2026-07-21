import { presenceOf, presenceLabel } from "../../lib/presence";

/** Punto de estado de actividad + etiqueta opcional. */
export default function PresenceDot({ lastActiveAt, showLabel = false }: {
  lastActiveAt?: string | null;
  showLabel?: boolean;
}) {
  const p = presenceOf(lastActiveAt);
  if (p === "offline") return null;
  const color = p === "now" ? "bg-emerald-500" : p === "recent" ? "bg-amber-400" : "bg-zinc-400";
  const label = presenceLabel(p);
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className={`inline-block h-2.5 w-2.5 rounded-full ${color} ${p === "now" ? "animate-pulse" : ""}`} />
      {showLabel && label && <span className="text-xs text-zinc-400">{label}</span>}
    </span>
  );
}
