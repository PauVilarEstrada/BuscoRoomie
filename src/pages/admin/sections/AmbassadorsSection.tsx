import { useEffect, useState } from "react";
import { Link } from "react-router";
import { Check, X } from "lucide-react";
import Button from "../../../components/ui/Button";
import { card, Empty, when } from "../../../components/admin/AdminUi";
import { getAmbassadors, reviewAmbassador, type AmbassadorRow } from "../../../services/adminService";

const STATUS = { pending: "Pendiente", approved: "Aprobado", rejected: "Rechazado" } as const;

/** Programa de embajadores: solicitudes y rendimiento (invitaciones). */
export default function AmbassadorsSection() {
  const [rows, setRows] = useState<AmbassadorRow[] | null>(null);
  const load = async () => setRows(await getAmbassadors().catch(() => []));
  useEffect(() => {
    void load();
  }, []);

  async function decide(id: string, approve: boolean) {
    await reviewAmbassador(id, approve).catch(() => undefined);
    await load();
  }

  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-muted">Al aprobar, la persona recibe la insignia, 5 Boosts y un aviso. Página pública: <Link to="/embajadores" className="underline">/embajadores</Link></p>
      {rows === null && <div className={`${card} h-24 animate-pulse`} />}
      {rows?.length === 0 && <Empty>Aún no hay solicitudes.</Empty>}
      {rows?.map((a) => (
        <article key={a.user_id} className={`${card} flex flex-col gap-2 sm:flex-row sm:items-start`}>
          <div className="min-w-0 flex-1 text-sm">
            <p className="font-semibold"><Link to={`/u/${a.user_id}`} className="hover:underline">{a.name}</Link> <span className="font-normal text-subtle">· {a.email}</span></p>
            <p>{a.university}{a.instagram ? ` · ${a.instagram}` : ""}</p>
            {a.motivation && <p className="mt-1 text-muted">«{a.motivation}»</p>}
            <p className="mt-1 text-xs text-subtle">{STATUS[a.status]} · {when(a.created_at)} · {a.referrals_count} invitados</p>
          </div>
          {a.status === "pending" && (
            <div className="flex gap-2">
              <Button size="sm" onClick={() => void decide(a.user_id, true)}><Check size={15} /> Aprobar</Button>
              <Button size="sm" variant="secondary" onClick={() => void decide(a.user_id, false)}><X size={15} /> Rechazar</Button>
            </div>
          )}
        </article>
      ))}
    </div>
  );
}
