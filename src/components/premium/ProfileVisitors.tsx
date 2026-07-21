import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Eye, Crown, Lock, MapPin } from "lucide-react";
import Button from "../ui/Button";
import { myVisitorCount, myVisitors, type Visitor } from "../../services/visitorsService";
import { useProfileStore } from "../../stores/profileStore";
import { ROLE_LABELS } from "../../lib/labels";
import type { Role } from "../../types/db";

/**
 * "Quién ha visitado tu perfil" — ventaja EXCLUSIVA del plan Pro.
 * Todos ven el número de visitantes; solo Pro ve quiénes son.
 */
export default function ProfileVisitors() {
  const profile = useProfileStore((s) => s.profile);
  const isPro = profile?.plan === "pro";
  const [count, setCount] = useState<number | null>(null);
  const [visitors, setVisitors] = useState<Visitor[]>([]);

  useEffect(() => {
    void myVisitorCount().then(setCount);
    if (isPro) void myVisitors().then(setVisitors);
  }, [isPro]);

  return (
    <section className="rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
      <div className="flex items-center justify-between">
        <h2 className="flex items-center gap-2 text-sm font-semibold">
          <Eye size={16} className="text-brand-500" /> Quién ha visitado tu perfil
        </h2>
        <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-600 dark:bg-amber-500/15 dark:text-amber-400">
          <Crown size={11} /> PRO
        </span>
      </div>

      <p className="mt-2 text-sm text-zinc-500 dark:text-zinc-400">
        {count === null
          ? "…"
          : count === 0
          ? "Aún no tienes visitas registradas (últimos 30 días)."
          : <>Te han visitado <strong className="text-brand-500">{count}</strong> {count === 1 ? "persona" : "personas"} en los últimos 30 días.</>}
      </p>

      {/* Pro: lista de visitantes */}
      {isPro ? (
        visitors.length > 0 && (
          <div className="mt-3 space-y-1.5">
            {visitors.map((v) => (
              <Link key={v.id} to={`/u/${v.id}`}
                className="flex items-center justify-between rounded-xl border border-zinc-200 px-3 py-2 text-sm transition hover:border-brand-300 dark:border-zinc-800">
                <span className="min-w-0">
                  <span className="font-semibold">{v.name}</span>
                  <span className="ml-2 inline-flex items-center gap-1 text-xs text-zinc-400">
                    <MapPin size={11} /> {v.location}
                    {v.role && ` · ${ROLE_LABELS[v.role as Role] ?? ""}`}
                  </span>
                </span>
                <span className="shrink-0 text-xs text-zinc-400">
                  {new Date(v.last_visit).toLocaleDateString("es-ES")}
                </span>
              </Link>
            ))}
          </div>
        )
      ) : (
        /* No Pro: gancho de conversión */
        <div className="mt-3 rounded-xl bg-gradient-to-br from-amber-50 to-brand-50 p-4 text-center dark:from-amber-500/10 dark:to-brand-500/10">
          <Lock size={22} className="mx-auto text-amber-500" />
          <p className="mt-2 text-sm font-semibold">Descubre quién se ha fijado en ti</p>
          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
            Ver la lista completa de tus visitantes es exclusivo del plan Pro.
          </p>
          <Link to="/pricing" className="mt-3 inline-block">
            <Button className="px-6"><Crown size={15} /> Hazte Pro</Button>
          </Link>
        </div>
      )}
    </section>
  );
}
