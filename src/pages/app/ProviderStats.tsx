import { tx } from "../../lib/tx";
import { useEffect, useState } from "react";

import { BadgeCheck, Eye, FileText, Flame, Heart, MessageCircle, Star, TrendingUp, Trophy } from "lucide-react";
import { ButtonLink } from "../../components/ui/Button";
import PageHeader, { EmptyState } from "../../components/ui/PageHeader";
import ListingVerification from "../../components/provider/ListingVerification";
import { rpc } from "../../lib/api";

interface Insights {
  views_total: number;
  views_7d: number;
  views_30d: number;
  likes_total: number;
  likes_7d: number;
  superlikes: number;
  matches: number;
  conversations: number;
  applications: { pending: number; accepted: number; rejected: number };
  rank: number | null;
  rank_total: number | null;
  city: string;
  price: number;
  zone_avg_price: number | null;
  verified: boolean;
  daily_views: { day: string; views: number }[];
}

const PERCENT = 100;
const CHART_HEIGHT = 96;
const MIN_BAR_PX = 2;

function priceVerdict(diff: number): string {
  if (diff > 0) return tx("Estás un {{v0}} % por encima.", { v0: diff });
  if (diff < 0) return tx("Estás un {{v0}} % por debajo.", { v0: -diff });
  return tx("Estás en la media.");
}

function Kpi({ icon, label, value, hint }: { icon: React.ReactNode; label: string; value: number | string; hint?: string }) {
  return (
    <div className="card p-4">
      <span className="mb-3 grid h-9 w-9 place-items-center rounded-xl bg-surface-2 text-brand-600 dark:text-brand-300">{icon}</span>
      <p className="text-2xl font-bold tabular-nums">{value}</p>
      <p className="text-xs text-muted">{label}</p>
      {hint && <p className="mt-1 text-xs font-medium text-emerald-600 dark:text-emerald-400">{hint}</p>}
    </div>
  );
}

/** Estadísticas del anuncio: visitas, likes, posición en tu ciudad y precio frente a la zona. */
export default function ProviderStatsPage() {
  const [data, setData] = useState<Insights | null | undefined>(undefined);

  useEffect(() => {
    void (async () => setData(await rpc<Insights | null>("provider_insights").catch(() => null)))();
  }, []);

  if (data === undefined) return <div className="card h-64 animate-pulse" />;
  if (data === null) {
    return (
      <>
        <PageHeader title={tx("Estadísticas")} back="/app/settings?tab=actividad" backLabel={tx("Perfil")} />
        <EmptyState icon={<TrendingUp size={26} />} title={tx("Solo para anuncios")} body={tx("Publica una habitación para ver cuántas personas la visitan y cómo se posiciona.")} />
      </>
    );
  }

  const max = Math.max(1, ...data.daily_views.map((d) => d.views));
  const priceDiff = data.zone_avg_price ? Math.round(((data.price - data.zone_avg_price) / data.zone_avg_price) * PERCENT) : null;

  return (
    <div>
      <PageHeader title={tx("Estadísticas de tu anuncio")} subtitle={tx("Cómo está funcionando tu habitación en {{v0}}.", { v0: data.city || "tu ciudad" })} back="/app/settings?tab=actividad" backLabel={tx("Perfil")} />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Kpi icon={<Eye size={18} />} label={tx("Visitas (30 días)")} value={data.views_30d} hint={data.views_7d ? tx("+{{v0}} esta semana", { v0: data.views_7d }) : undefined} />
        <Kpi icon={<Heart size={18} />} label={tx("Likes recibidos")} value={data.likes_total} hint={data.likes_7d ? tx("+{{v0}} esta semana", { v0: data.likes_7d }) : undefined} />
        <Kpi icon={<Flame size={18} />} label={tx("Matches")} value={data.matches} />
        <Kpi icon={<MessageCircle size={18} />} label={tx("Conversaciones")} value={data.conversations} />
      </div>

      <section className="card mt-4 p-5">
        <h2 className="mb-4 font-semibold">{tx("Visitas de los últimos 14 días")}</h2>
        <div className="flex h-28 items-end gap-1.5" role="img" aria-label={tx("Gráfico de visitas diarias")}>
          {data.daily_views.map((d) => (
            <div key={d.day} className="group flex flex-1 flex-col items-center gap-1">
              <div className="w-full rounded-t-md bg-brand-500/80 transition group-hover:bg-brand-600" style={{ height: `${Math.max(MIN_BAR_PX, (d.views / max) * CHART_HEIGHT)}px` }} title={`${d.views} visitas`} />
              <span className="text-[10px] text-subtle">{new Date(d.day).getDate()}</span>
            </div>
          ))}
        </div>
      </section>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <section className="card p-5">
          <h2 className="mb-1 flex items-center gap-2 font-semibold"><Trophy size={18} className="text-amber-500" /> {tx("Posición en")}{" "}{data.city || tx("tu ciudad")}</h2>
          {data.rank && data.rank_total ? (
            <p className="text-sm text-muted">{tx("Tu anuncio es el")}{" "}<b className="text-fg">nº {data.rank}</b> de {data.rank_total} {tx("por interés en los últimos 30 días.")}</p>
          ) : (
            <p className="text-sm text-muted">{tx("Aún no hay datos suficientes.")}</p>
          )}
        </section>
        <section className="card p-5">
          <h2 className="mb-1 flex items-center gap-2 font-semibold"><Star size={18} className="text-brand-500 dark:text-brand-300" /> {tx("Precio frente a la zona")}</h2>
          {priceDiff !== null ? (
            <p className="text-sm text-muted">
              {tx("Pides")}{" "}<b className="text-fg">{data.price} €</b>{tx("; la media es")}{" "}{data.zone_avg_price} €.{" "}
              {priceVerdict(priceDiff)}
            </p>
          ) : (
            <p className="text-sm text-muted">{tx("No hay suficientes anuncios en tu zona para comparar.")}</p>
          )}
        </section>
      </div>

      <section className="card mt-4 flex items-center gap-4 p-5">
        <FileText size={22} className="text-brand-600 dark:text-brand-300" />
        <div className="flex-1 text-sm">
          <p className="font-semibold">{tx("Solicitudes")}</p>
          <p className="text-muted">{data.applications.pending} {tx("pendientes ·")}{" "}{data.applications.accepted} {tx("aceptadas ·")}{" "}{data.applications.rejected} rechazadas</p>
        </div>
        <ButtonLink to="/app/applications" size="sm" variant="outline">{tx("Ver")}</ButtonLink>
      </section>

      <div className="mt-4">
        {data.verified ? (
          <p className="card flex items-center gap-3 p-5 text-sm"><BadgeCheck className="text-emerald-500" /> {tx("Tu piso está verificado y muestra la insignia en tu anuncio.")}</p>
        ) : (
          <ListingVerification />
        )}
      </div>
    </div>
  );
}
