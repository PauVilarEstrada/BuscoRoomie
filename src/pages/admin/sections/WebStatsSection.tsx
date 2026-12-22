import { useEffect, useState } from "react";
import { Globe } from "lucide-react";
import { card, Empty, Metric } from "../../../components/admin/AdminUi";
import { getWebStats, type WebStats } from "../../../services/publicService";

const RANGES = [7, 30, 90] as const;
const PERCENT = 100;

function Bars({ rows, label }: { rows: { name: string; views: number }[]; label: string }) {
  const max = Math.max(1, ...rows.map((r) => r.views));
  return (
    <div className={card}>
      <h3 className="mb-3 text-sm font-bold">{label}</h3>
      {rows.length === 0 && <p className="text-sm text-subtle">Sin datos todavía.</p>}
      <ul className="flex flex-col gap-2">
        {rows.map((r) => (
          <li key={r.name} className="text-sm">
            <div className="flex justify-between gap-3"><span className="truncate">{r.name}</span><span className="font-semibold">{r.views}</span></div>
            <div className="mt-1 h-1.5 rounded-full bg-surface-2"><div className="h-full rounded-full bg-brand-500" style={{ width: `${(r.views / max) * PERCENT}%` }} /></div>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Visitas a las páginas públicas: contadores agregados de nuestra propia analítica (sin cookies ni IP). */
export default function WebStatsSection() {
  const [days, setDays] = useState<number>(30);
  const [stats, setStats] = useState<WebStats | null>(null);
  useEffect(() => {
    setStats(null);
    void (async () => setStats(await getWebStats(days).catch(() => null)))();
  }, [days]);

  const total = stats?.daily.reduce((n, d) => n + d.views, 0) ?? 0;
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-lg font-bold"><Globe size={18} /> Visitas web</h2>
        <div className="flex gap-2">
          {RANGES.map((r) => (
            <button key={r} onClick={() => setDays(r)}
              className={`rounded-full px-3 py-1.5 text-sm font-semibold ${days === r ? "bg-fg text-canvas" : "bg-surface-2 text-muted"}`}>{r} días</button>
          ))}
        </div>
      </div>
      {!stats && <Empty>Cargando…</Empty>}
      {stats && (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Metric label="Páginas vistas" value={total} icon={Globe} />
            {stats.devices.map((d) => <Metric key={d.device} label={d.device} value={d.views} />)}
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            <Bars label="Páginas más vistas" rows={stats.paths.map((p) => ({ name: p.path, views: p.views }))} />
            <Bars label="De dónde vienen" rows={stats.referrers.map((r) => ({ name: r.referrer, views: r.views }))} />
            <Bars label="Idioma" rows={stats.langs.map((l) => ({ name: l.lang.toUpperCase(), views: l.views }))} />
            <Bars label="Por día" rows={stats.daily.slice(-14).map((d) => ({ name: d.day, views: d.views }))} />
          </div>
          <p className="text-xs text-subtle">Solo contadores agregados: sin cookies, sin IP y sin identificadores. No cuenta a quien elige «Solo necesarias» ni a quien envía «No rastrear».</p>
        </>
      )}
    </div>
  );
}
