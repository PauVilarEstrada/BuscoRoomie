import { tx } from "../../lib/tx";
import { useEffect, useMemo, useState } from "react";

import { Calendar, Check, FileText, Inbox, Send, X } from "lucide-react";
import Avatar from "../../components/ui/Avatar";
import Button, { ButtonLink } from "../../components/ui/Button";
import Modal from "../../components/ui/Modal";
import PageHeader, { EmptyState } from "../../components/ui/PageHeader";
import { inputClass } from "../../components/ui/forms";
import {
  documentUrl, getReceivedApplications, getSentApplications, setApplicationStatus, withdrawApplication, type Application,
} from "../../services/applicationService";
import { useProfileStore } from "../../stores/profileStore";
import { ageFrom, one } from "../../types/db";

type Tab = "received" | "sent";

const STATUS: Record<Application["status"], { label: string; tone: string }> = {
  pending: { label: tx("Pendiente"), tone: "bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300" },
  accepted: { label: tx("Aceptada"), tone: "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300" },
  rejected: { label: tx("Rechazada"), tone: "bg-red-100 text-red-700 dark:bg-red-500/15 dark:text-red-300" },
};

function StatusChip({ status }: { status: Application["status"] }) {
  return <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${STATUS[status].tone}`}>{STATUS[status].label}</span>;
}

/** Solicitudes formales de habitación: recibidas (anunciante) y enviadas (quien busca). */
export default function Applications() {
  const profile = useProfileStore((s) => s.profile);
  const isProvider = profile?.role === "room_provider";
  const [tab, setTab] = useState<Tab>(isProvider ? "received" : "sent");
  const [received, setReceived] = useState<Application[]>([]);
  const [sent, setSent] = useState<Application[]>([]);
  const [loading, setLoading] = useState(true);
  const [answer, setAnswer] = useState<{ app: Application; status: "accepted" | "rejected" } | null>(null);
  const [note, setNote] = useState("");

  useEffect(() => {
    void (async () => {
      const [r, s] = await Promise.all([getReceivedApplications().catch(() => []), getSentApplications().catch(() => [])]);
      setReceived(r);
      setSent(s);
      setLoading(false);
    })();
  }, []);

  const pendingCount = useMemo(() => received.filter((a) => a.status === "pending").length, [received]);

  async function confirmAnswer() {
    if (!answer) return;
    const { app, status } = answer;
    setReceived((xs) => xs.map((x) => (x.id === app.id ? { ...x, status, response_note: note } : x)));
    setAnswer(null);
    await setApplicationStatus(app.id, status, note);
    setNote("");
  }

  async function withdraw(a: Application) {
    if (!window.confirm(tx("¿Retirar esta solicitud?"))) return;
    setSent((xs) => xs.filter((x) => x.id !== a.id));
    await withdrawApplication(a.id);
  }

  const list = tab === "received" ? received : sent;

  return (
    <div>
      <PageHeader title={tx("Solicitudes")} subtitle={tx("Peticiones formales para reservar una habitación.")} back="/app/settings?tab=actividad" backLabel={tx("Perfil")} />

      <div className="mb-4 inline-flex rounded-full bg-surface-2 p-1" role="tablist">
        {([["received", tx("Recibidas"), Inbox], ["sent", tx("Enviadas"), Send]] as const).map(([id, label, Icon]) => (
          <button
            key={id}
            role="tab"
            aria-selected={tab === id}
            onClick={() => setTab(id)}
            className={`flex h-9 items-center gap-2 rounded-full px-4 text-sm font-medium transition ${tab === id ? "bg-surface text-fg shadow-sm" : "text-muted hover:text-fg"}`}
          >
            <Icon size={16} /> {label}
            {id === "received" && pendingCount > 0 && <span className="rounded-full bg-accent-500 px-1.5 text-[11px] font-bold text-white">{pendingCount}</span>}
          </button>
        ))}
      </div>

      {loading && <div className="card h-40 animate-pulse" />}

      {!loading && list.length === 0 && (
        tab === "received" ? (
          <EmptyState icon={<Inbox size={26} />} title={tx("Aún no has recibido solicitudes")} body={tx("Cuando alguien quiera reservar tu habitación, lo verás aquí con su mensaje y documentación.")} />
        ) : (
          <EmptyState
            icon={<Send size={26} />}
            title={tx("No has enviado solicitudes")}
            body={tx("Desde un anuncio en Explorar puedes pedir la habitación formalmente con tu fecha de entrada.")}
            action={<ButtonLink to="/app/feed">{tx("Ir a Explorar")}</ButtonLink>}
          />
        )
      )}

      <ul className="space-y-3">
        {list.map((a) => {
          const person = tab === "received" ? a.applicant : a.provider;
          const flat = tab === "sent" ? one(a.provider?.provider_profiles) : null;
          return (
            <li key={a.id} className="card p-4">
              <div className="flex items-center gap-3">
                <Avatar name={person?.name ?? "?"} photos={person?.photos} size="lg" />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">
                    {person?.name}{person?.birth_date && tab === "received" ? `, ${ageFrom(person.birth_date)}` : ""}
                  </p>
                  <p className="truncate text-sm text-muted">
                    {flat ? tx("{{v0}} · {{v1}} €/mes", { v0: flat.flat_location, v1: flat.price }) : person?.location}
                  </p>
                  {a.move_in && <p className="mt-0.5 inline-flex items-center gap-1 text-xs text-subtle"><Calendar size={12} /> Entrada: {new Date(a.move_in).toLocaleDateString()}</p>}
                </div>
                <StatusChip status={a.status} />
              </div>
              {a.message && <p className="mt-3 rounded-xl bg-surface-2 p-3 text-sm">{a.message}</p>}
              {a.response_note && <p className="mt-2 text-sm text-muted"><b className="text-fg">Respuesta:</b> {a.response_note}</p>}
              <div className="mt-3 flex flex-wrap items-center gap-2">
                {a.has_doc && (
                  <a href={documentUrl(a.id)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-600 hover:underline dark:text-brand-300">
                    <FileText size={14} /> {tx("Documentación adjunta")}
                  </a>
                )}
                <span className="flex-1" />
                {tab === "received" && a.status === "pending" && (
                  <>
                    <Button size="sm" variant="outline" onClick={() => setAnswer({ app: a, status: "rejected" })}><X size={15} /> {tx("Rechazar")}</Button>
                    <Button size="sm" onClick={() => setAnswer({ app: a, status: "accepted" })}><Check size={15} /> {tx("Aceptar")}</Button>
                  </>
                )}
                {tab === "sent" && a.status === "pending" && (
                  <Button size="sm" variant="ghost" onClick={() => void withdraw(a)}>{tx("Retirar")}</Button>
                )}
              </div>
            </li>
          );
        })}
      </ul>

      <Modal open={answer !== null} onClose={() => setAnswer(null)} title={answer?.status === "accepted" ? tx("Aceptar solicitud") : tx("Rechazar solicitud")}>
        <p className="mb-3 text-sm text-muted">
          {answer?.status === "accepted"
            ? tx("Le avisaremos de que la habitación es suya. Añade los siguientes pasos (fianza, firma, llaves).")
            : tx("Le avisaremos con amabilidad. Puedes explicar el motivo si quieres.")}
        </p>
        <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3} maxLength={500} placeholder={tx("Mensaje opcional")} className={`${inputClass} h-auto py-2.5`} />
        <Button className="mt-4 w-full" variant={answer?.status === "accepted" ? "primary" : "danger"} onClick={() => void confirmAnswer()}>
          {answer?.status === "accepted" ? tx("Aceptar") : tx("Rechazar")}
        </Button>
      </Modal>
    </div>
  );
}
