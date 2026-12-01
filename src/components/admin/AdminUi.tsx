import type { LucideIcon } from "lucide-react";

export const card = "rounded-2xl border border-line bg-surface p-4";

/** Tarjeta de métrica del panel. */
export function Metric({ label, value, icon: Icon, color = "text-brand-500" }: {
  label: string; value: number | string | undefined; icon?: LucideIcon; color?: string;
}) {
  return (
    <div className={card}>
      {Icon && <Icon size={18} className={`mb-2 ${color}`} />}
      <p className="text-2xl font-extrabold">{value ?? "—"}</p>
      <p className="text-xs text-muted">{label}</p>
    </div>
  );
}

/** Bloque vacío para listas sin elementos. */
export function Empty({ children }: { children: React.ReactNode }) {
  return <p className={`${card} text-sm text-subtle`}>{children}</p>;
}

export const when = (iso: string) => new Date(iso).toLocaleString("es-ES", { dateStyle: "short", timeStyle: "short" });
