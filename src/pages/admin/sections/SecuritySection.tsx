import { useEffect, useState } from "react";
import { Fingerprint, ScrollText } from "lucide-react";
import { card, Empty, when } from "../../../components/admin/AdminUi";
import { getAuditLog, getDuplicates, type AuditEntry, type DuplicateDevice } from "../../../services/adminService";

const EVENTS = ["", "login", "login_failed", "login_locked", "register", "password_changed", "password_reset", "mfa_enabled", "mfa_disabled", "mfa_recovery_used", "session_revoked", "account_deleted", "admin_action"];

/** Seguridad: cuentas que comparten dispositivo y registro de auditoría. */
export default function SecuritySection() {
  const [dups, setDups] = useState<DuplicateDevice[] | null>(null);
  const [audit, setAudit] = useState<AuditEntry[] | null>(null);
  const [event, setEvent] = useState("");

  useEffect(() => {
    void (async () => setDups(await getDuplicates().catch(() => [])))();
  }, []);
  useEffect(() => {
    setAudit(null);
    void (async () => setAudit(await getAuditLog(event || undefined).catch(() => [])))();
  }, [event]);

  return (
    <div className="flex flex-col gap-6">
      <section>
        <h2 className="mb-1 flex items-center gap-2 text-lg font-bold"><Fingerprint size={18} /> Dispositivos con varias cuentas</h2>
        <p className="mb-3 text-sm text-muted">Puede ser una pareja que comparte ordenador o alguien que vuelve tras un baneo. Revisa antes de actuar.</p>
        {dups === null && <div className={`${card} h-20 animate-pulse`} />}
        {dups?.length === 0 && <Empty>No hay dispositivos compartidos.</Empty>}
        <div className="grid gap-3 sm:grid-cols-2">
          {dups?.map((d, i) => (
            <article key={i} className={card}>
              <p className="mb-2 text-sm font-semibold">{d.label ?? "Dispositivo desconocido"} · {d.accounts.length} cuentas</p>
              <ul className="space-y-1 text-sm">
                {d.accounts.map((a) => (
                  <li key={a.id} className="flex items-center justify-between gap-2">
                    <span className="truncate">{a.name ?? "—"} <span className="text-subtle">{a.email}</span></span>
                    {a.banned && <span className="rounded-full bg-red-500/10 px-2 py-0.5 text-xs font-semibold text-red-600">Baneada</span>}
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      </section>

      <section>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-lg font-bold"><ScrollText size={18} /> Auditoría</h2>
          <select value={event} onChange={(e) => setEvent(e.target.value)} className="rounded-xl border border-line bg-surface px-3 py-1.5 text-sm">
            {EVENTS.map((ev) => <option key={ev} value={ev}>{ev || "Todos los eventos"}</option>)}
          </select>
        </div>
        {audit === null && <div className={`${card} h-20 animate-pulse`} />}
        {audit?.length === 0 && <Empty>Sin eventos.</Empty>}
        {audit && audit.length > 0 && (
          <div className={`${card} overflow-x-auto p-0`}>
            <table className="w-full text-left text-sm">
              <thead className="text-xs text-subtle"><tr><th className="p-3">Fecha</th><th className="p-3">Evento</th><th className="p-3">Cuenta</th><th className="p-3">IP</th><th className="p-3">Detalle</th></tr></thead>
              <tbody>
                {audit.map((a) => (
                  <tr key={a.id} className="border-t border-line">
                    <td className="whitespace-nowrap p-3">{when(a.created_at)}</td>
                    <td className="p-3 font-mono text-xs">{a.event}</td>
                    <td className="p-3">{a.email ?? "—"}</td>
                    <td className="p-3 font-mono text-xs">{a.ip ?? "—"}</td>
                    <td className="max-w-xs truncate p-3 font-mono text-xs text-muted">{Object.keys(a.meta ?? {}).length ? JSON.stringify(a.meta) : ""}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
