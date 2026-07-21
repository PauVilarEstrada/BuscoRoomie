/**
 * Gráficas ligeras en SVG puro (sin librerías extra, para no engordar el bundle).
 * - LineChart: series temporales (altas, matches, mensajes, likes)
 * - BarChart: comparativa simple
 * - Donut: distribución (planes, roles, verificación)
 */
export interface Point { day: string; [k: string]: string | number }

const COLORS = ["#ec4899", "#6366f1", "#10b981", "#f59e0b", "#06b6d4", "#f43f5e"];

export function LineChart({ data, keys, height = 160 }: { data: Point[]; keys: string[]; height?: number }) {
  if (data.length === 0) return <p className="py-8 text-center text-sm text-zinc-400">Sin datos todavía</p>;
  const w = 600;
  const pad = 8;
  const max = Math.max(1, ...data.flatMap((d) => keys.map((k) => Number(d[k]) || 0)));
  const x = (i: number) => pad + (i * (w - pad * 2)) / Math.max(1, data.length - 1);
  const y = (v: number) => height - pad - (v / max) * (height - pad * 2);

  return (
    <div className="w-full overflow-hidden">
      <svg viewBox={`0 0 ${w} ${height}`} className="w-full" preserveAspectRatio="none">
        {[0.25, 0.5, 0.75].map((f) => (
          <line key={f} x1={pad} x2={w - pad} y1={height * f} y2={height * f}
            className="stroke-zinc-200 dark:stroke-zinc-800" strokeWidth={1} />
        ))}
        {keys.map((k, ki) => (
          <polyline key={k} fill="none" stroke={COLORS[ki % COLORS.length]} strokeWidth={2}
            strokeLinejoin="round" strokeLinecap="round"
            points={data.map((d, i) => `${x(i)},${y(Number(d[k]) || 0)}`).join(" ")} />
        ))}
      </svg>
      <div className="mt-2 flex flex-wrap gap-3 text-xs">
        {keys.map((k, ki) => (
          <span key={k} className="inline-flex items-center gap-1.5 text-zinc-500 dark:text-zinc-400">
            <span className="h-2 w-2 rounded-full" style={{ background: COLORS[ki % COLORS.length] }} /> {k}
          </span>
        ))}
        <span className="ml-auto text-zinc-400">máx. {max}</span>
      </div>
    </div>
  );
}

export function Donut({ data, size = 130 }: { data: { key: string; value: number }[]; size?: number }) {
  const total = data.reduce((s, d) => s + d.value, 0) || 1;
  const r = size / 2 - 12;
  const c = 2 * Math.PI * r;
  let offset = 0;

  return (
    <div className="flex items-center gap-4">
      <svg width={size} height={size} className="-rotate-90 shrink-0">
        {data.map((d, i) => {
          const len = (d.value / total) * c;
          const el = (
            <circle key={d.key} cx={size / 2} cy={size / 2} r={r} fill="none"
              stroke={COLORS[i % COLORS.length]} strokeWidth={14}
              strokeDasharray={`${len} ${c - len}`} strokeDashoffset={-offset} />
          );
          offset += len;
          return el;
        })}
      </svg>
      <div className="flex flex-col gap-1 text-xs">
        {data.map((d, i) => (
          <span key={d.key} className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full" style={{ background: COLORS[i % COLORS.length] }} />
            <span className="font-medium">{d.key}</span>
            <span className="text-zinc-400">{d.value} ({Math.round((d.value / total) * 100)}%)</span>
          </span>
        ))}
      </div>
    </div>
  );
}

export function BarChart({ data, height = 140 }: { data: { key: string; value: number }[]; height?: number }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <div className="flex items-end gap-2" style={{ height }}>
      {data.map((d, i) => (
        <div key={d.key} className="flex flex-1 flex-col items-center gap-1">
          <span className="text-[10px] font-bold text-zinc-500">{d.value}</span>
          <div className="w-full rounded-t-md transition-all"
            style={{ height: `${(d.value / max) * (height - 30)}px`, background: COLORS[i % COLORS.length] }} />
          <span className="truncate text-[10px] text-zinc-400">{d.key}</span>
        </div>
      ))}
    </div>
  );
}
