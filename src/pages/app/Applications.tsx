import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, FileText, Check, X, Calendar } from "lucide-react";
import Button from "../../components/ui/Button";
import { getReceivedApplications, setApplicationStatus, documentUrl, type Application } from "../../services/applicationService";
import { avatarUrl } from "../../lib/avatar";
import { ageFrom } from "../../types/db";

/** Solicitudes formales recibidas (para quien ofrece habitación). */
export default function Applications() {
  const [apps, setApps] = useState<Application[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => { getReceivedApplications().then(setApps).finally(() => setLoading(false)); }, []);

  async function decide(a: Application, status: "accepted" | "rejected") {
    setApps((xs) => xs.map((x) => (x.id === a.id ? { ...x, status } : x)));
    await setApplicationStatus(a.id, status);
  }

  return (
    <div className="flex flex-col gap-4">
      <Link to="/app/settings" className="inline-flex items-center gap-1.5 text-sm text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100">
        <ArrowLeft size={16} /> Configuración
      </Link>
      <h1 className="flex items-center gap-2 text-2xl font-bold"><FileText size={22} className="text-brand-500" /> Solicitudes recibidas</h1>

      {loading ? (
        <div className="grid min-h-[30vh] place-items-center"><div className="h-8 w-8 animate-spin rounded-full border-2 border-brand-500 border-t-transparent" /></div>
      ) : apps.length === 0 ? (
        <p className="py-16 text-center text-sm text-zinc-500 dark:text-zinc-400">
          Aún no has recibido solicitudes para tu habitación.
        </p>
      ) : (
        apps.map((a) => {
          const url = a.applicant ? avatarUrl(a.applicant.photos) : null;
          return (
            <div key={a.id} className="rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
              <div className="flex items-center gap-3">
                {url ? <img src={url} alt="" className="h-12 w-12 rounded-full object-cover" />
                  : <span className="grid h-12 w-12 place-items-center rounded-full bg-brand-50 font-bold text-brand-500 dark:bg-brand-500/10">{a.applicant?.name?.[0] ?? "?"}</span>}
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{a.applicant?.name}{a.applicant ? `, ${ageFrom(a.applicant.birth_date)}` : ""}</p>
                  {a.move_in && <p className="inline-flex items-center gap-1 text-xs text-zinc-400"><Calendar size={12} /> Entrada: {new Date(a.move_in).toLocaleDateString("es-ES")}</p>}
                </div>
                {a.status !== "pending" && (
                  <span className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${a.status === "accepted" ? "bg-emerald-100 text-emerald-600 dark:bg-emerald-500/10" : "bg-red-100 text-red-600 dark:bg-red-500/10"}`}>
                    {a.status === "accepted" ? "Aceptada" : "Rechazada"}
                  </span>
                )}
              </div>
              {a.message && <p className="mt-3 rounded-xl bg-zinc-50 p-3 text-sm dark:bg-zinc-800/50">{a.message}</p>}
              {a.doc_path && (
                <a href={documentUrl(a.doc_path)} target="_blank" rel="noreferrer" className="mt-2 inline-flex items-center gap-1.5 text-sm font-medium text-brand-500 hover:underline">
                  <FileText size={14} /> Ver documentación adjunta
                </a>
              )}
              {a.status === "pending" && (
                <div className="mt-3 flex gap-2">
                  <Button className="flex-1" onClick={() => decide(a, "accepted")}><Check size={16} /> Aceptar</Button>
                  <Button variant="secondary" className="flex-1 !text-red-500" onClick={() => decide(a, "rejected")}><X size={16} /> Rechazar</Button>
                </div>
              )}
            </div>
          );
        })
      )}
    </div>
  );
}
