import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Ban } from "lucide-react";
import Modal from "../../../components/ui/Modal";
import Button from "../../../components/ui/Button";
import { Select, inputClass } from "../../../components/ui/forms";
import { blockReasonLabel } from "../../../lib/labels";
import { card } from "../../../components/admin/AdminUi";
import * as admin from "../../../services/adminService";
import type { BlockReason } from "../../../types/db";

/** Denuncias: tickets con notas internas y bloqueo de identidad. */
export default function ReportsSection({ onChange }: { onChange: () => void }) {
  const { t } = useTranslation();
  const [tickets, setTickets] = useState<admin.Ticket[]>([]);
  const [ticket, setTicketOpen] = useState<admin.Ticket | null>(null);
  const [ticketNotes, setTicketNotes] = useState("");
  const [docUrl, setDocUrl] = useState<string | null>(null);
  const loadAll = async () => {
    setTickets(await admin.getTickets().catch(() => []));
    onChange();
  };
  useEffect(() => {
    void loadAll();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  async function saveTicket(status: string) {
    if (!ticket) return;
    await admin.setTicket(ticket.id, status, ticketNotes).catch(() => {});
    setTicketOpen(null);
    setTicketNotes("");
    await loadAll();
  }
  async function banFull(tk: admin.Ticket) {
    await admin.banIdentity(tk.reported_id, `${t("adm.report")}: ${tk.reason}`).catch(() => {});
    setTicketOpen(null);
    await loadAll();
  }
  return (
    <>
        <div className="flex flex-col gap-3">
          <h2 className="text-lg font-bold">{t("adm.report_tickets")}</h2>
          {tickets.length === 0 ? <p className="text-sm text-subtle">{t("adm.no_reports")}</p> : (
            tickets.map((tk) => (
              <button key={tk.id} onClick={() => { setTicketOpen(tk); setTicketNotes(tk.admin_notes ?? ""); }}
                className={`${card} flex items-center gap-3 text-left transition hover:border-brand-300`}>
                <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${
                  tk.status === "open" ? "bg-red-500" : tk.status === "in_review" ? "bg-amber-500" : "bg-emerald-500"
                }`} />
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">
                    {tk.reported_name} {tk.reported_last_name ?? ""}
                    {tk.is_banned && <span className="ml-2 rounded-full bg-red-100 px-2 py-0.5 text-[10px] font-bold text-red-600 dark:bg-red-500/10">{t("adm.banned_badge")}</span>}
                  </p>
                  <p className="truncate text-xs text-subtle">
                    {blockReasonLabel(tk.reason as BlockReason)} · {t("adm.reports_count", { n: tk.total_reports })} · {new Date(tk.created_at).toLocaleDateString()}
                  </p>
                </div>
                <span className="shrink-0 text-xs font-semibold text-subtle">{tk.status}</span>
              </button>
            ))
          )}
        </div>
      <Modal open={ticket !== null} onClose={() => setTicketOpen(null)}>
        {ticket && (
          <>
            <h2 className="text-lg font-bold">{ticket.reported_name} {ticket.reported_last_name ?? ""}</h2>
            <div className="mt-3 rounded-xl bg-surface-2 p-3 text-sm">
              <p><strong>{t("adm.reason")}:</strong> {blockReasonLabel(ticket.reason as BlockReason)}</p>
              {ticket.details && <p className="mt-1 text-muted">"{ticket.details}"</p>}
              <p className="mt-2 text-xs text-subtle">
                Email: {ticket.reported_email ?? "—"} · {t("adm.phone_abbr")}: {ticket.reported_phone ?? "—"}
                {ticket.id_doc_path ? ` · ${t("adm.id_uploaded")}` : ` · ${t("adm.no_id")}`}
              </p>
              <p className="text-xs text-subtle">{t("adm.total_reports")}: {ticket.total_reports}</p>
            </div>
            {ticket.id_doc_path && (
              <button onClick={async () => setDocUrl(await admin.getIdDocUrl(ticket.reported_id))}
                className="mt-2 text-sm font-medium text-brand-500 dark:text-brand-300 hover:underline">{t("adm.view_id_doc")}</button>
            )}
            <textarea rows={2} value={ticketNotes} onChange={(e) => setTicketNotes(e.target.value)}
              placeholder={t("adm.internal_notes")} className={`${inputClass} mt-3`} />
            <div className="mt-3 flex flex-wrap gap-2">
              <Select value={ticket.status} onChange={(e) => saveTicket(e.target.value)}>
                <option value="open">{t("adm.status_open")}</option>
                <option value="in_review">{t("adm.status_in_review")}</option>
                <option value="resolved">{t("adm.status_resolved")}</option>
                <option value="dismissed">{t("adm.status_dismissed")}</option>
              </Select>
            </div>
            <div className="mt-4 flex gap-2">
              <Button variant="secondary" className="flex-1" onClick={() => saveTicket(ticket.status)}>{t("adm.save_notes")}</Button>
              <Button className="flex-1 !bg-red-500 hover:!bg-red-600" onClick={() => banFull(ticket)}>
                <Ban size={16} /> {t("adm.block_identity")}
              </Button>
            </div>
            <p className="mt-2 text-[11px] text-subtle">
              {t("adm.perma_ban_note")}
            </p>
          </>
        )}
      </Modal>

      <Modal open={docUrl !== null} onClose={() => setDocUrl(null)}>
        <h2 className="mb-3 text-lg font-bold">{t("adm.id_document")}</h2>
        {docUrl && (docUrl.includes(".pdf")
          ? <iframe src={docUrl} title={t("adm.document")} className="h-[60vh] w-full rounded-xl" />
          : <img src={docUrl} alt={t("adm.document")} className="max-h-[60vh] w-full rounded-xl object-contain" />)}
        <Button className="mt-4 w-full" onClick={() => setDocUrl(null)}>{t("common.close")}</Button>
      </Modal>

    </>
  );
}
