import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { HelpCircle } from "lucide-react";
import Modal from "../../../components/ui/Modal";
import Button from "../../../components/ui/Button";
import { inputClass } from "../../../components/ui/forms";
import { card } from "../../../components/admin/AdminUi";
import { listSupportTickets, setSupportTicket, listFaqGaps, type SupportTicket, type SupportStatus, type FaqGap } from "../../../services/supportService";

/** Soporte: tickets escalados desde el chat de ayuda y preguntas sin respuesta. */
export default function SupportSection() {
  const { t } = useTranslation();
  const [support, setSupport] = useState<SupportTicket[]>([]);
  const [supportOpen, setSupportOpen] = useState<SupportTicket | null>(null);
  const [supportNotes, setSupportNotes] = useState("");
  const [gaps, setGaps] = useState<FaqGap[]>([]);
  useEffect(() => {
    void (async () => {
      const [s, g] = await Promise.all([listSupportTickets().catch(() => []), listFaqGaps().catch(() => [])]);
      setSupport(s);
      setGaps(g);
    })();
  }, []);
  return (
    <>
        <div className="flex flex-col gap-6">
          {/* Tickets escalados desde el chatbot */}
          <div>
            <h2 className="mb-1 text-lg font-bold">{t("adm.support_tickets")}</h2>
            <p className="mb-3 text-sm text-muted">
              {t("adm.support_desc")}
            </p>
            <div className="flex flex-col gap-2">
              {support.length === 0 ? (
                <p className={card + " text-sm text-subtle"}>{t("adm.no_support_tickets")}</p>
              ) : (
                support.map((s) => (
                  <button key={s.id} onClick={() => { setSupportOpen(s); setSupportNotes(s.admin_notes ?? ""); }}
                    className={card + " flex items-center gap-3 text-left transition-colors hover:border-brand-400"}>
                    <span className={[
                      "h-2.5 w-2.5 shrink-0 rounded-full",
                      s.status === "open" ? "bg-red-500"
                        : s.status === "in_review" ? "bg-amber-500"
                        : s.status === "answered" ? "bg-emerald-500" : "bg-zinc-400",
                    ].join(" ")} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold">{s.subject}</p>
                      <p className="truncate text-xs text-muted">
                        {s.name ?? t("adm.no_account")} · {s.email} · {s.lang.toUpperCase()} ·{" "}
                        {new Date(s.created_at).toLocaleDateString()}
                      </p>
                    </div>
                    <span className="shrink-0 text-xs font-semibold text-subtle">{s.status}</span>
                  </button>
                ))
              )}
            </div>
          </div>

          {/* Preguntas que el chatbot no supo responder */}
          <div>
            <h2 className="mb-1 flex items-center gap-2 text-lg font-bold">
              <HelpCircle size={18} className="text-brand-500 dark:text-brand-300" /> {t("adm.unanswered_q")}
            </h2>
            <p className="mb-3 text-sm text-muted">
              {t("adm.unanswered_desc_1")}{" "}
              <code className="rounded bg-surface-2 px-1 text-xs">public/faq/qa.*.txt</code>{" "}
              {t("adm.unanswered_desc_2")}
            </p>
            <div className={card + " overflow-x-auto p-0"}>
              {gaps.length === 0 ? (
                <p className="p-4 text-sm text-subtle">{t("adm.no_gaps")}</p>
              ) : (
                <table className="w-full text-sm">
                  <thead className="border-b border-line text-left text-xs text-subtle">
                    <tr>
                      <th className="p-3 font-semibold">{t("adm.col_question")}</th>
                      <th className="p-3 font-semibold">{t("adm.col_language")}</th>
                      <th className="p-3 text-right font-semibold">{t("adm.col_times")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {gaps.map((g, i) => (
                      <tr key={i} className="border-b border-line last:border-0/60">
                        <td className="p-3">{g.question}</td>
                        <td className="p-3 text-subtle">{g.lang.toUpperCase()}</td>
                        <td className="p-3 text-right font-bold text-brand-500 dark:text-brand-300">{g.times}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      <Modal open={supportOpen !== null} onClose={() => setSupportOpen(null)}>
        {supportOpen && (
          <>
            <h2 className="text-lg font-bold">{supportOpen.subject}</h2>
            <p className="mt-1 text-sm text-muted">
              {supportOpen.name ?? t("adm.no_account")} · {supportOpen.email} ·{" "}
              {supportOpen.lang.toUpperCase()} · {new Date(supportOpen.created_at).toLocaleString()}
            </p>

            <div className="mt-4 max-h-48 overflow-y-auto rounded-xl bg-surface-2 p-3 text-sm whitespace-pre-wrap">
              {supportOpen.message}
            </div>

            {supportOpen.bot_context && (
              <>
                <p className="mt-4 text-xs font-semibold text-subtle">{t("adm.bot_context")}</p>
                <div className="mt-1 max-h-32 overflow-y-auto rounded-xl bg-surface-2 p-3 text-xs whitespace-pre-wrap text-muted dark:text-subtle">
                  {supportOpen.bot_context}
                </div>
              </>
            )}

            <textarea
              rows={3}
              value={supportNotes}
              onChange={(e) => setSupportNotes(e.target.value)}
              placeholder={t("adm.internal_notes_dots")}
              className={inputClass + " mt-4"}
            />

            <div className="mt-4 flex flex-wrap gap-2">
              {(["in_review", "answered", "closed"] as SupportStatus[]).map((st) => (
                <Button key={st} variant="secondary" className="flex-1"
                  onClick={async () => {
                    await setSupportTicket(supportOpen.id, st, supportNotes).catch(() => {});
                    setSupportOpen(null); setSupportNotes("");
                    setSupport(await listSupportTickets().catch(() => []));
                  }}>
                  {st === "in_review" ? t("adm.status_in_review") : st === "answered" ? t("adm.status_answered") : t("adm.status_close")}
                </Button>
              ))}
            </div>

            <a href={`mailto:${supportOpen.email}?subject=Re: ${encodeURIComponent(supportOpen.subject)}`}
              className="mt-3 block text-center text-sm font-semibold text-brand-500 dark:text-brand-300 hover:underline">
              {t("adm.reply_email")}
            </a>
          </>
        )}
      </Modal>

    </>
  );
}
