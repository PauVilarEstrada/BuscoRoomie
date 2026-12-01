import { useEffect, useState } from "react";
import { Gauge } from "lucide-react";
import { card, Empty } from "../../../components/admin/AdminUi";
import { getLatency, type RouteLatency } from "../../../services/adminService";

const RANGES = [
  { hours: 1, label: "1 h" },
  { hours: 24, label: "24 h" },
  { hours: 168, label: "7 días" },
] as const;
const SLOW_MS = 500;
const WARN_MS = 200;
const PERCENT = 100;

const tone = (ms: number | null) => {
  if (ms === null || ms >= SLOW_MS) return "text-red-600";
  return ms >= WARN_MS ? "text-amber-600" : "text-emerald-600";
};
const lt = (ms: number | null) => (ms === null ? "≥ 2 s" : `< ${ms} ms`);

/** Latencia por endpoint medida en nuestro propio servidor (sin servicios externos). */
export default function PerformanceSection() {
  const [hours, setHours] = useState<number>(24);
  const [rows, setRows] = useState<RouteLatency[] | null>(null);
  useEffect(() => {
    setRows(null);
    void (async () => setRows(await getLatency(hours).catch(() => [])))();
  }, [hours]);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-lg font-bold"><Gauge size={18} /> Latencia por endpoint</h2>
        <div className="flex gap-2">
          {RANGES.map((r) => (
            <button key={r.hours} onClick={() => setHours(r.hours)}
              className={`rounded-full px-3 py-1.5 text-sm font-semibold ${hours === r.hours ? "bg-fg text-canvas" : "bg-surface-2 text-muted"}`}>{r.label}</button>
          ))}
        </div>
      </div>
      <p className="text-sm text-muted">Ordenado por tiempo total consumido (peticiones × media). Los percentiles son aproximados (histograma por tramos).</p>
      {rows === null && <div className={`${card} h-24 animate-pulse`} />}
      {rows?.length === 0 && <Empty>Sin datos en este periodo.</Empty>}
      {rows && rows.length > 0 && (
        <div className={`${card} overflow-x-auto p-0`}>
          <table className="w-full text-left text-sm">
            <thead className="text-xs text-subtle">
              <tr><th className="p-3">Endpoint</th><th className="p-3 text-right">Peticiones</th><th className="p-3 text-right">Media</th><th className="p-3 text-right">p50</th><th className="p-3 text-right">p95</th><th className="p-3 text-right">Máx.</th><th className="p-3 text-right">Errores 5xx</th></tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.route} className="border-t border-line">
                  <td className="p-3 font-mono text-xs">{r.route}</td>
                  <td className="p-3 text-right">{r.count}</td>
                  <td className={`p-3 text-right font-semibold ${tone(r.avg_ms)}`}>{r.avg_ms} ms</td>
                  <td className="p-3 text-right">{lt(r.p50_lt_ms)}</td>
                  <td className={`p-3 text-right ${tone(r.p95_lt_ms)}`}>{lt(r.p95_lt_ms)}</td>
                  <td className="p-3 text-right">{r.max_ms} ms</td>
                  <td className={`p-3 text-right ${r.errors ? "text-red-600" : "text-subtle"}`}>{r.errors ? `${r.errors} (${Math.round((r.errors / r.count) * PERCENT)} %)` : "0"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
