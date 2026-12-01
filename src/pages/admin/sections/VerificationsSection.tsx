import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Check, X } from "lucide-react";
import Modal from "../../../components/ui/Modal";
import Button from "../../../components/ui/Button";
import { card, Metric } from "../../../components/admin/AdminUi";
import * as admin from "../../../services/adminService";
import ListingVerificationQueue from "./ListingVerificationQueue";

/** Verificaciones de identidad (DNI) y de pisos. */
export default function VerificationsSection({ overview, onChange }: { overview: admin.AdminOverview | null; onChange: () => void }) {
  const { t } = useTranslation();
  const [pendingIds, setPendingIds] = useState<admin.PendingId[]>([]);
  const [docUrl, setDocUrl] = useState<string | null>(null);
  useEffect(() => {
    void (async () => setPendingIds(await admin.getPendingIds().catch(() => [])))();
  }, []);
  async function decideId(id: string, approve: boolean) {
    setPendingIds((xs) => xs.filter((x) => x.id !== id));
    await admin.reviewId(id, approve).catch(() => {});
    onChange();
  }
  return (
    <>
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-3 gap-3">
            <Metric label={t("adm.m_verified_phone")} value={overview?.verified_phone} />
            <Metric label={t("adm.m_verified_id")} value={overview?.verified_id} />
            <Metric label={t("adm.m_pending")} value={overview?.pending_ids} color="text-amber-500" />
          </div>
          <h2 className="text-lg font-bold">{t("adm.pending_requests")}</h2>
          {pendingIds.length === 0 ? <p className="text-sm text-subtle">{t("adm.no_pending_verifs")}</p> : (
            pendingIds.map((u) => (
              <div key={u.id} className={`${card} flex items-center gap-3`}>
                <span className="grid h-9 w-9 place-items-center rounded-full bg-brand-50 font-bold text-brand-500 dark:text-brand-300 dark:bg-brand-500/10">{u.name[0]}</span>
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{u.name}</p>
                  <button onClick={async () => setDocUrl(await admin.getIdDocUrl(u.id))} className="text-xs font-medium text-brand-500 dark:text-brand-300 hover:underline">
                    {t("adm.view_id_doc")}
                  </button>
                </div>
                <button onClick={() => decideId(u.id, true)} aria-label={t("adm.approve")}
                  className="grid h-9 w-9 place-items-center rounded-full text-emerald-500 hover:bg-emerald-50 dark:hover:bg-emerald-500/10"><Check size={18} /></button>
                <button onClick={() => decideId(u.id, false)} aria-label={t("adm.reject")}
                  className="grid h-9 w-9 place-items-center rounded-full text-red-500 hover:bg-red-50 dark:hover:bg-red-500/10"><X size={18} /></button>
              </div>
            ))
          )}
        </div>
      <ListingVerificationQueue />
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
