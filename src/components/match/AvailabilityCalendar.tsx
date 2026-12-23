import { tx } from "../../lib/tx";
import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

/** Calendario visual de disponibilidad (marca en rojo los periodos ocupados). */
export default function AvailabilityCalendar({
  availableFrom, unavailable = [],
}: {
  availableFrom?: string | null;
  unavailable?: { from: string; to: string }[];
}) {
  const [month, setMonth] = useState(() => { const d = new Date(); d.setDate(1); return d; });

  const year = month.getFullYear();
  const m = month.getMonth();
  const firstDay = (new Date(year, m, 1).getDay() + 6) % 7; // lunes = 0
  const days = new Date(year, m + 1, 0).getDate();
  const from = availableFrom ? new Date(availableFrom) : null;

  const busy = (d: Date) =>
    unavailable.some((r) => r.from && r.to && d >= new Date(r.from) && d <= new Date(r.to));
  const notYet = (d: Date) => from && d < from;

  const cells: (Date | null)[] = [];
  for (let i = 0; i < firstDay; i++) cells.push(null);
  for (let d = 1; d <= days; d++) cells.push(new Date(year, m, d));

  return (
    <div className="rounded-xl border border-line p-3">
      <div className="mb-2 flex items-center justify-between">
        <button onClick={() => setMonth(new Date(year, m - 1, 1))} className="text-subtle hover:text-brand-500"><ChevronLeft size={16} /></button>
        <span className="text-sm font-semibold capitalize">{month.toLocaleDateString("es-ES", { month: "long", year: "numeric" })}</span>
        <button onClick={() => setMonth(new Date(year, m + 1, 1))} className="text-subtle hover:text-brand-500"><ChevronRight size={16} /></button>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center text-[10px] text-subtle">
        {["L", "M", "X", "J", "V", "S", "D"].map((d, i) => <span key={i}>{d}</span>)}
      </div>
      <div className="mt-1 grid grid-cols-7 gap-1">
        {cells.map((d, i) => (
          <div key={i} className={`grid aspect-square place-items-center rounded-md text-[11px] ${
            !d ? "" : busy(d) ? "bg-red-100 text-red-500 line-through dark:bg-red-500/15"
              : notYet(d) ? "bg-surface-2 text-zinc-300 dark:text-zinc-600"
              : "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400"
          }`}>
            {d?.getDate() ?? ""}
          </div>
        ))}
      </div>
      <div className="mt-2 flex gap-3 text-[10px] text-subtle">
        <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-emerald-400" /> {tx("Libre")}</span>
        <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-red-400" /> {tx("Ocupado")}</span>
      </div>
    </div>
  );
}
