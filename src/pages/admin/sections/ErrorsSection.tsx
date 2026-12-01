import { useEffect, useState } from "react";
import { Bug, Check, Monitor, Server, ShieldBan } from "lucide-react";
import Button from "../../../components/ui/Button";
import { card, Empty, when } from "../../../components/admin/AdminUi";
import { getErrors, resolveError, type ErrorEvent } from "../../../services/adminService";

const FILTERS = [
  { id: "open", label: "Abiertos" },
  { id: "resolved", label: "Resueltos" },
  { id: "all", label: "Todos" },
] as const;

/** Errores de cliente y servidor agrupados por huella (monitorización propia, sin servicios externos). */
export default function ErrorsSection() {
  const [status, setStatus] = useState<(typeof FILTERS)[number]["id"]>("open");
  const [rows, setRows] = useState<ErrorEvent[] | null>(null);
  const [open, setOpen] = useState<number | null>(null);

  useEffect(() => {
    setRows(null);
    void (async () => setRows(await getErrors(status).catch(() => [])))();
  }, [status]);

  async function resolve(id: number) {
    setRows((xs) => xs?.filter((x) => x.id !== id) ?? null);
    await resolveError(id).catch(() => undefined);
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex gap-2">
        {FILTERS.map((f) => (
          <button key={f.id} onClick={() => setStatus(f.id)}
            className={`rounded-full px-3 py-1.5 text-sm font-semibold ${status === f.id ? "bg-fg text-canvas" : "bg-surface-2 text-muted"}`}>{f.label}</button>
        ))}
      </div>
      {rows === null && <div className={`${card} h-20 animate-pulse`} />}
      {rows?.length === 0 && <Empty>Sin errores. Todo en orden.</Empty>}
      {rows?.map((e) => (
        <article key={e.id} className={card}>
          <div className="flex items-start gap-3">
            <span className="mt-0.5 text-subtle">{e.source === "server" && <Server size={17} />}{e.source === "client" && <Monitor size={17} />}{e.source === "csp" && <ShieldBan size={17} />}</span>
            <button className="min-w-0 flex-1 text-left" onClick={() => setOpen(open === e.id ? null : e.id)}>
              <p className="break-words font-mono text-sm font-semibold">{e.message}</p>
              <p className="mt-1 text-xs text-muted">
                {e.occurrences}× · última {when(e.last_seen)} · primera {when(e.first_seen)}{e.url ? ` · ${e.url}` : ""}
              </p>
            </button>
            {!e.resolved_at && <Button size="sm" variant="secondary" onClick={() => void resolve(e.id)}><Check size={15} /> Resuelto</Button>}
          </div>
          {open === e.id && (
            <div className="mt-3 space-y-2">
              {e.stack && <pre className="max-h-72 overflow-auto rounded-xl bg-surface-2 p-3 text-xs">{e.stack}</pre>}
              {e.user_agent && <p className="text-xs text-subtle"><Bug size={12} className="mr-1 inline" />{e.user_agent}</p>}
            </div>
          )}
        </article>
      ))}
    </div>
  );
}
