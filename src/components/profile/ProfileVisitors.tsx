import { tx } from "../../lib/tx";
import { useEffect, useState } from "react";
import { Link } from "react-router";
import { Eye, MapPin } from "lucide-react";
import Avatar from "../ui/Avatar";
import { myVisitors, type Visitor } from "../../services/visitorsService";
import { roleLabel } from "../../lib/labels";
import type { Role } from "../../types/db";

const SHOWN = 8;

/** Quién ha visitado tu perfil en los últimos 30 días (gratis para todos). */
export default function ProfileVisitors() {
  const [visitors, setVisitors] = useState<Visitor[] | null>(null);
  const [all, setAll] = useState(false);

  useEffect(() => {
    void (async () => setVisitors(await myVisitors().catch(() => [])))();
  }, []);

  const list = all ? visitors ?? [] : (visitors ?? []).slice(0, SHOWN);
  return (
    <section className="card p-5">
      <h2 className="flex items-center gap-2 text-base font-semibold"><Eye size={17} className="text-brand-600 dark:text-brand-300" /> {tx("Quién ha visitado tu perfil")}</h2>
      <p className="mt-1 text-sm text-muted">
        {visitors === null && tx("Cargando…")}
        {visitors?.length === 0 && tx("Aún no tienes visitas en los últimos 30 días. Completa tu perfil para aparecer más.")}
        {visitors && visitors.length > 0 && (visitors.length === 1 ? tx("1 persona en los últimos 30 días.") : tx("{{v0}} personas en los últimos 30 días.", { v0: visitors.length }))}
      </p>
      {list.length > 0 && (
        <ul className="mt-3 space-y-1.5">
          {list.map((v) => (
            <li key={v.id}>
              <Link to={`/u/${v.id}`} className="flex items-center gap-3 rounded-xl border border-line px-3 py-2 text-sm transition hover:border-brand-300">
                <Avatar name={v.name} size="sm" />
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">{v.name}</span>
                  <span className="flex items-center gap-1 truncate text-xs text-subtle">
                    <MapPin size={11} /> {v.location}{v.role && ` · ${roleLabel(v.role as Role)}`}
                  </span>
                </span>
                <span className="shrink-0 text-xs text-subtle">{new Date(v.last_visit).toLocaleDateString("es-ES")}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {visitors && visitors.length > SHOWN && !all && (
        <button onClick={() => setAll(true)} className="mt-2 text-sm font-semibold text-brand-600 dark:text-brand-300">{tx("Ver todas (")}{visitors.length})</button>
      )}
    </section>
  );
}
