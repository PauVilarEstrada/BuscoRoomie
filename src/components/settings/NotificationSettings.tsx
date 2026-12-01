import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { Bell, BellOff, ChevronRight, SlidersHorizontal } from "lucide-react";
import Button from "../ui/Button";
import { Toggle } from "../ui/forms";
import { subscribeToPush } from "../../services/pushService";
import { isDndActive, setDnd, updateProfileFields } from "../../services/profileService";
import { useProfileStore } from "../../stores/profileStore";

type Perm = NotificationPermission | "unsupported";
type Pref = "weekly_email" | "notify_likes" | "notify_messages" | "notify_alerts";

const currentPerm = (): Perm => (typeof Notification === "undefined" ? "unsupported" : Notification.permission);
const PERM_TEXT: Record<Perm, string> = {
  granted: "settings.notif_on",
  denied: "settings.notif_denied",
  default: "settings.notif_default",
  unsupported: "settings.notif_default",
};

/** Avisos del dispositivo, no molestar y qué notificar (push y email). */
export default function NotificationSettings() {
  const { t } = useTranslation();
  const { profile, refresh } = useProfileStore();
  const [perm, setPerm] = useState<Perm>(currentPerm);
  const [dnd, setDndState] = useState(false);

  useEffect(() => setDndState(isDndActive(profile)), [profile]);

  async function enablePush() {
    await subscribeToPush().catch(() => undefined);
    setPerm(currentPerm());
  }
  async function toggleDnd(v: boolean) {
    setDndState(v);
    await setDnd(v).catch(() => undefined);
    await refresh();
  }
  async function togglePref(field: Pref, v: boolean) {
    await updateProfileFields({ [field]: v }).catch(() => undefined);
    await refresh();
  }

  return (
    <>
      <section className="card flex items-center justify-between gap-4 p-5">
        <div className="flex items-center gap-3">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-500/10 dark:text-brand-300"><Bell size={22} /></span>
          <div>
            <h2 className="text-base font-semibold">{t("settings.notifications")}</h2>
            <p className="text-sm text-muted">{t(PERM_TEXT[perm])}</p>
          </div>
        </div>
        {perm === "default" && <Button variant="secondary" size="sm" onClick={() => void enablePush()}>{t("settings.activate")}</Button>}
      </section>

      <section className="card p-5">
        <h2 className="mb-3 text-base font-semibold">{t("settings.what_notify")}</h2>
        <div className="flex flex-col gap-2">
          <Toggle label={t("settings.notif_likes")} checked={profile?.notify_likes ?? true} onChange={(v) => void togglePref("notify_likes", v)} />
          <Toggle label={t("settings.notif_msgs")} checked={profile?.notify_messages ?? true} onChange={(v) => void togglePref("notify_messages", v)} />
          <Toggle label={t("settings.notif_alerts")} checked={profile?.notify_alerts ?? true} onChange={(v) => void togglePref("notify_alerts", v)} />
          <Toggle label={t("settings.notif_email")} checked={profile?.weekly_email ?? false} onChange={(v) => void togglePref("weekly_email", v)} />
        </div>
        <Link to="/app/searches" className="mt-3 flex items-center justify-between rounded-xl border border-line px-4 py-3 text-sm font-medium transition hover:border-brand-300">
          <span className="flex items-center gap-2"><SlidersHorizontal size={16} className="text-brand-600 dark:text-brand-300" /> {t("settings.saved_searches")}</span>
          <ChevronRight size={16} className="text-subtle" />
        </Link>
      </section>

      <section className="card p-5">
        <div className="flex items-center gap-3">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-surface-2 text-muted"><BellOff size={22} /></span>
          <div className="flex-1">
            <h2 className="text-base font-semibold">{t("settings.dnd")}</h2>
            <p className="text-sm text-muted">{t("settings.dnd_desc")}</p>
          </div>
        </div>
        <div className="mt-3"><Toggle label={dnd ? t("settings.dnd_on") : t("settings.dnd_off")} checked={dnd} onChange={(v) => void toggleDnd(v)} /></div>
      </section>
    </>
  );
}
