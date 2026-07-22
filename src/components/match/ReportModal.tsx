import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Flag } from "lucide-react";
import Modal from "../ui/Modal";
import Button from "../ui/Button";
import { Select, inputClass } from "../ui/forms";
import { reportProfile } from "../../services/favoritesService";
import { BLOCK_REASON_KEYS, blockReasonLabel } from "../../lib/labels";
import type { BlockReason } from "../../types/db";

/** Denunciar un perfil desde la tarjeta (independiente del bloqueo del chat). */
export default function ReportModal({ targetId, onClose }: {
  targetId: string | null;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const [reason, setReason] = useState<BlockReason>("perfil_falso");
  const [details, setDetails] = useState("");
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState(false);

  async function submit() {
    if (!targetId) return;
    setSending(true);
    try {
      await reportProfile(targetId, reason, details);
      setDone(true);
      setTimeout(() => { setDone(false); setDetails(""); onClose(); }, 1400);
    } finally {
      setSending(false);
    }
  }

  return (
    <Modal open={targetId !== null} onClose={onClose}>
      {done ? (
        <div className="py-4 text-center">
          <div className="mb-2 text-4xl">✅</div>
          <p className="font-semibold">{t("report.thanks")}</p>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
            {t("report.thanks_body")}
          </p>
        </div>
      ) : (
        <>
          <div className="mb-3 flex items-center gap-2 text-red-500">
            <Flag size={20} />
            <h2 className="text-lg font-bold">{t("report.title")}</h2>
          </div>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            {t("report.subtitle")}
          </p>
          <div className="mt-4 flex flex-col gap-3">
            <Select value={reason} onChange={(e) => setReason(e.target.value as BlockReason)}>
              {BLOCK_REASON_KEYS.map((v) => <option key={v} value={v}>{blockReasonLabel(v)}</option>)}
            </Select>
            <textarea rows={3} value={details} onChange={(e) => setDetails(e.target.value)}
              placeholder={t("report.details_ph")} className={inputClass} />
          </div>
          <div className="mt-5 flex gap-3">
            <Button variant="secondary" className="flex-1" onClick={onClose}>{t("common.cancel")}</Button>
            <Button className="flex-1 !bg-red-500 hover:!bg-red-600" disabled={sending} onClick={submit}>
              {sending ? t("report.sending") : t("report.submit")}
            </Button>
          </div>
        </>
      )}
    </Modal>
  );
}
