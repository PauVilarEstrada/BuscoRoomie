import { tx } from "../../lib/tx";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate } from "react-router";
import { AlertTriangle, ChevronRight, CircleCheck, DoorOpen, RefreshCcw, SlidersHorizontal, Trash2 } from "lucide-react";
import Button from "../ui/Button";
import Modal from "../ui/Modal";
import RoomsManager from "../provider/RoomsManager";
import { foundRoomie, setListingAvailable } from "../../services/roomsService";
import { resetRole } from "../../services/profileService";
import { roleLabel } from "../../lib/labels";
import { getListingStatus, type ListingStatus } from "../../services/listingService";
import { useProfileStore } from "../../stores/profileStore";
import { one } from "../../types/db";

/** Situación (busco / ofrezco), preferencias y gestión del anuncio. */
export default function ListingSettings() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { profile, refresh, clear } = useProfileStore();
  const [roleModal, setRoleModal] = useState(false);
  const [changingRole, setChangingRole] = useState(false);
  const [removeModal, setRemoveModal] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const provider = profile?.role === "room_provider";
  const [status, setStatus] = useState<ListingStatus | null>(null);

  useEffect(() => {
    if (!provider) return;
    void (async () => setStatus(await getListingStatus()))();
  }, [provider, profile]);

  useEffect(() => {
    setHidden(one(profile?.provider_profiles)?.available === false);
  }, [profile]);

  async function found() {
    setMsg(null);
    try {
      const h = await foundRoomie();
      setHidden(h);
      setMsg(h ? t("settings.found_hidden") : t("settings.found_multi"));
      await refresh();
    } catch {
      setMsg(t("settings.found_error"));
    }
  }

  async function republish() {
    await setListingAvailable(true).catch(() => undefined);
    setHidden(false);
    setMsg(t("settings.republished"));
    await refresh();
  }

  async function removeListing() {
    await resetRole().catch(() => undefined);
    setRemoveModal(false);
    await refresh();
    navigate("/app");
  }

  async function changeRole() {
    setChangingRole(true);
    try {
      await resetRole();
      clear();
      navigate("/onboarding");
    } finally {
      setChangingRole(false);
    }
  }

  return (
    <>
      <section className="card p-5">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold">{t("settings.situation")}</h2>
            <p className="text-sm text-muted">{profile?.role ? roleLabel(profile.role) : "—"}</p>
          </div>
          <Button variant="secondary" size="sm" onClick={() => setRoleModal(true)}><RefreshCcw size={15} /> {t("settings.change")}</Button>
        </div>
        <Link to="/app/settings/preferences"
          className="mt-3 flex items-center justify-between rounded-xl border border-line px-4 py-3 text-sm font-medium transition hover:border-brand-300">
          <span className="flex items-center gap-2"><SlidersHorizontal size={16} className="text-brand-600 dark:text-brand-300" />
            {provider ? t("settings.edit_listing") : t("settings.edit_prefs_long")}</span>
          <ChevronRight size={16} className="text-subtle" />
        </Link>
      </section>

      {provider && (
        <section id="anuncio" className="card p-5">
          <h2 className="mb-1 flex items-center gap-2 text-base font-semibold"><DoorOpen size={17} className="text-brand-600 dark:text-brand-300" /> {t("settings.rooms_title")}</h2>
          {status?.available && (
            <p className="mb-2 text-xs text-subtle">
              {tx("Cada 14 días te preguntaremos si sigue disponible. Próxima comprobación:")}{" "}{new Date(status.next_check_at).toLocaleDateString("es-ES")}.
            </p>
          )}
          <RoomsManager />
          <div className="mt-4 border-t border-line pt-4">
            <p className="text-sm font-semibold">{t("settings.found_q")}</p>
            <p className="mt-1 text-sm text-muted">{t("settings.found_body")}</p>
            {msg && <p role="status" className="mt-2 text-sm text-emerald-600">{msg}</p>}
            <div className="mt-3 flex flex-wrap gap-2">
              <Button variant="secondary" size="sm" onClick={() => void found()}><CircleCheck size={15} /> {t("settings.found_btn")}</Button>
              {hidden && <Button variant="secondary" size="sm" onClick={() => void republish()}><RefreshCcw size={15} /> {t("settings.republish")}</Button>}
              <Button variant="secondary" size="sm" className="!text-red-600" onClick={() => setRemoveModal(true)}><Trash2 size={15} /> {t("settings.delete_listing")}</Button>
            </div>
          </div>
        </section>
      )}

      <Modal open={roleModal} onClose={() => setRoleModal(false)}>
        <h2 className="text-lg font-bold">{t("settings.role_modal_title")}</h2>
        <p className="mt-2 text-sm text-muted">{t("settings.role_modal_body", { role: profile?.role ? roleLabel(profile.role) : "" })}</p>
        <div className="mt-5 flex gap-3">
          <Button variant="secondary" className="flex-1" onClick={() => setRoleModal(false)}>{t("common.cancel")}</Button>
          <Button className="flex-1" loading={changingRole} onClick={() => void changeRole()}>{t("settings.yes_change")}</Button>
        </div>
      </Modal>

      <Modal open={removeModal} onClose={() => setRemoveModal(false)}>
        <div className="mb-3 flex items-center gap-2 text-red-600"><AlertTriangle size={20} /><h2 className="text-lg font-bold">{t("settings.delete_listing")}</h2></div>
        <p className="text-sm text-muted">{t("settings.remove_listing_body")}</p>
        <div className="mt-5 flex gap-3">
          <Button variant="secondary" className="flex-1" onClick={() => setRemoveModal(false)}>{t("common.cancel")}</Button>
          <Button variant="danger" className="flex-1" onClick={() => void removeListing()}>{t("settings.delete_listing")}</Button>
        </div>
      </Modal>
    </>
  );
}
