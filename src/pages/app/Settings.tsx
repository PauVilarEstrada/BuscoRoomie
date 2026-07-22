import { useEffect, useRef, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Sun, Moon, RefreshCcw, LogOut, Star, Trash2, ImagePlus, AlertTriangle, Crown, Bell, ShieldCheck, SlidersHorizontal, ChevronRight, Heart, DoorOpen, CircleCheck } from "lucide-react";
import RoomsManager from "../../components/provider/RoomsManager";
import ProfileVisitors from "../../components/premium/ProfileVisitors";
import { foundRoomie, setListingAvailable } from "../../services/roomsService";
import { one } from "../../types/db";
import PhoneVerifyCard from "../../components/verify/PhoneVerifyCard";
import IdVerifyCard from "../../components/verify/IdVerifyCard";
import SocialCards from "../../components/social/SocialCards";
import CompletenessBar from "../../components/profile/CompletenessBar";
import BadgeShowcase from "../../components/profile/BadgeShowcase";
import BioAssistant from "../../components/profile/BioAssistant";
import LanguageSelect from "../../components/ui/LanguageSelect";
import { Share2, BarChart3, Sparkles, FileText, Calculator } from "lucide-react";
import { subscribeToPush } from "../../services/pushService";
import { setDnd, isDndActive } from "../../services/profileService";
import { BellOff } from "lucide-react";
import { Toggle } from "../../components/ui/forms";
import Button from "../../components/ui/Button";
import Modal from "../../components/ui/Modal";
import { Field, TextInput, inputClass } from "../../components/ui/forms";
import { useThemeStore, type Theme } from "../../stores/themeStore";
import { useProfileStore } from "../../stores/profileStore";
import { useAuthStore } from "../../stores/authStore";
import {
  updateProfileFields, resetRole, addPhotos, deletePhoto, setAvatar, photoUrl, deleteAccount,
} from "../../services/profileService";
import { roleLabel } from "../../lib/labels";

const cardClass =
  "rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900";

export default function Settings() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { theme, setTheme } = useThemeStore();
  const { profile, refresh, clear } = useProfileStore();
  const signOut = useAuthStore((s) => s.signOut);
  const fileRef = useRef<HTMLInputElement>(null);

  const [form, setForm] = useState({
    name: "", last_name: "", location: "", bio: "", instagram: "", phone: "", intro_video_url: "", languages: "", music: "",
  });
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [roleModal, setRoleModal] = useState(false);
  const [changingRole, setChangingRole] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [deleteModal, setDeleteModal] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [notifPerm, setNotifPerm] = useState<NotificationPermission | "unsupported">(
    typeof Notification !== "undefined" ? Notification.permission : "unsupported"
  );
  const [dnd, setDndState] = useState(false);
  const [foundMsg, setFoundMsg] = useState<string | null>(null);
  const [listingHidden, setListingHidden] = useState(false);
  const [removeListingModal, setRemoveListingModal] = useState(false);

  useEffect(() => { setDndState(isDndActive(profile)); }, [profile]);

  useEffect(() => {
    const prov = profile ? one(profile.provider_profiles) : null;
    setListingHidden(prov?.available === false);
  }, [profile]);

  async function handleFoundRoomie() {
    setFoundMsg(null);
    try {
      const hidden = await foundRoomie();
      setListingHidden(hidden);
      setFoundMsg(hidden ? t("settings.found_hidden") : t("settings.found_multi"));
      await refresh();
    } catch {
      setFoundMsg(t("settings.found_error"));
    }
  }

  async function handleRepublish() {
    await setListingAvailable(true).catch(() => {});
    setListingHidden(false);
    setFoundMsg(t("settings.republished"));
    await refresh();
  }

  async function confirmRemoveListing() {
    await resetRole().catch(() => {});
    setRemoveListingModal(false);
    await refresh();
    navigate("/app");
  }

  async function toggleDnd(v: boolean) {
    setDndState(v);
    await setDnd(v).catch(() => {});
    await refresh();
  }

  async function togglePref(field: "weekly_email" | "notify_likes" | "notify_messages" | "notify_alerts", v: boolean) {
    await updateProfileFields({ [field]: v }).catch(() => {});
    await refresh();
  }

  useEffect(() => {
    if (!profile) return;
    setForm({
      name: profile.name,
      last_name: profile.last_name ?? "",
      location: profile.location,
      bio: profile.bio,
      instagram: profile.instagram ?? "",
      phone: profile.phone ?? "",
      intro_video_url: profile.intro_video_url ?? "",
      languages: (profile.languages ?? []).join(", "),
      music: (profile.spotify_artists ?? []).join(", "),
    });
  }, [profile]);

  const set = (k: keyof typeof form, v: string) => setForm({ ...form, [k]: v });
  const personPhotos = (profile?.photos ?? [])
    .filter((p) => p.kind === "person")
    .sort((a, b) => Number(b.is_avatar ?? false) - Number(a.is_avatar ?? false) || a.position - b.position);

  async function save() {
    setSaving(true);
    setMsg(null);
    try {
      await updateProfileFields({
        name: form.name.trim(),
        last_name: form.last_name.trim() || null,
        location: form.location.trim(),
        bio: form.bio.trim(),
        instagram: form.instagram.trim() || null,
        phone: form.phone.trim() || null,
        intro_video_url: form.intro_video_url.trim() || null,
        languages: form.languages.split(",").map((s) => s.trim()).filter(Boolean),
        spotify_artists: form.music.split(",").map((s) => s.trim()).filter(Boolean),
      });
      await refresh();
      setMsg(t("settings.saved_ok"));
    } catch (e) {
      // El trigger de la BD lanza error si el nombre se cambió hace <14 días
      setMsg(e instanceof Error ? e.message : t("settings.save_error"));
    } finally {
      setSaving(false);
    }
  }

  async function onAddPhotos(files: FileList | null) {
    if (!files?.length) return;
    setPhotoBusy(true);
    try {
      await addPhotos(Array.from(files), "person", personPhotos.length);
      await refresh();
    } finally {
      setPhotoBusy(false);
    }
  }

  async function onSetAvatar(id: string) {
    setPhotoBusy(true);
    try {
      await setAvatar(id);
      await refresh();
    } finally {
      setPhotoBusy(false);
    }
  }

  async function onDeletePhoto(photo: { id: string; storage_path: string }) {
    if (personPhotos.length <= 1) return; // siempre al menos una
    setPhotoBusy(true);
    try {
      await deletePhoto(photo);
      await refresh();
    } finally {
      setPhotoBusy(false);
    }
  }

  async function confirmRoleChange() {
    setChangingRole(true);
    try {
      await resetRole();
      clear();
      navigate("/onboarding");
    } finally {
      setChangingRole(false);
    }
  }

  async function confirmDeleteAccount() {
    setDeleting(true);
    try {
      await deleteAccount();
      clear();
      navigate("/");
    } finally {
      setDeleting(false);
    }
  }

  async function logout() {
    await signOut();
    clear();
    navigate("/");
  }

  const themeOptions: { value: Theme; label: string; icon: typeof Sun }[] = [
    { value: "light", label: t("settings.theme_light"), icon: Sun },
    { value: "dark", label: t("settings.theme_dark"), icon: Moon },
  ];

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-bold">{t("settings.title")}</h1>

      <CompletenessBar profile={profile} />

      <BadgeShowcase profile={profile} />

      {profile?.role === "room_provider" && (
        <div className="grid grid-cols-2 gap-3">
          <Link to="/app/stats" className={`${cardClass} flex flex-col items-start gap-2`}>
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-sky-50 text-sky-500 dark:bg-sky-500/10"><BarChart3 size={20} /></span>
            <span className="text-sm font-semibold">{t("settings.stats")}</span>
          </Link>
          <Link to="/app/applications" className={`${cardClass} flex flex-col items-start gap-2`}>
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand-50 text-brand-500 dark:bg-brand-500/10"><FileText size={20} /></span>
            <span className="text-sm font-semibold">{t("settings.applications")}</span>
          </Link>
        </div>
      )}

      <Link to="/app/calculator" className={`${cardClass} flex items-center gap-3 transition hover:border-brand-300`}>
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-500 dark:bg-brand-500/10"><Calculator size={22} /></span>
        <div className="text-left">
          <h2 className="text-sm font-semibold">{t("settings.calculator")}</h2>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">{t("settings.calc_desc")}</p>
        </div>
      </Link>

      {/* Mis fotos */}
      <section className={cardClass}>
        <h2 className="mb-1 text-sm font-semibold text-zinc-500 dark:text-zinc-400">{t("settings.my_photos")}</h2>
        <p className="mb-3 text-xs text-zinc-400">
          {t("settings.photos_hint")}
        </p>
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
          {personPhotos.map((p) => (
            <div key={p.id} className={`relative aspect-square overflow-hidden rounded-xl ${p.is_avatar ? "ring-2 ring-brand-500" : ""}`}>
              <img src={photoUrl(p.storage_path)} alt="" className="h-full w-full object-cover" />
              {p.is_avatar && (
                <span className="absolute top-1 left-1 rounded-full bg-brand-500 px-1.5 py-0.5 text-[9px] font-bold text-white">
                  {t("settings.avatar_badge")}
                </span>
              )}
              <div className="absolute right-1 bottom-1 flex gap-1">
                {!p.is_avatar && (
                  <button onClick={() => onSetAvatar(p.id)} disabled={photoBusy} aria-label={t("settings.make_avatar")}
                    className="grid h-6 w-6 place-items-center rounded-full bg-black/60 text-white hover:bg-brand-500">
                    <Star size={13} />
                  </button>
                )}
                {personPhotos.length > 1 && (
                  <button onClick={() => onDeletePhoto(p)} disabled={photoBusy} aria-label={t("settings.delete_photo")}
                    className="grid h-6 w-6 place-items-center rounded-full bg-black/60 text-white hover:bg-red-500">
                    <Trash2 size={13} />
                  </button>
                )}
              </div>
            </div>
          ))}
          {personPhotos.length < 5 && (
            <button onClick={() => fileRef.current?.click()} disabled={photoBusy}
              className="grid aspect-square place-items-center rounded-xl border-2 border-dashed border-zinc-300 text-zinc-400 transition hover:border-brand-400 hover:text-brand-500 dark:border-zinc-700">
              <ImagePlus size={22} />
            </button>
          )}
        </div>
        <input ref={fileRef} type="file" accept="image/*" multiple hidden
          onChange={(e) => { void onAddPhotos(e.target.files); e.target.value = ""; }} />
      </section>

      {/* Perfil */}
      <section className={cardClass}>
        <h2 className="mb-3 text-sm font-semibold text-zinc-500 dark:text-zinc-400">
          {t("settings.profile")}
        </h2>
        <div className="flex flex-col gap-3">
          <div className="grid grid-cols-2 gap-3">
            <Field label={t("settings.f_name")} hint={t("settings.f_name_hint")}>
              <TextInput value={form.name} onChange={(e) => set("name", e.target.value)} />
            </Field>
            <Field label={t("settings.f_lastname")}>
              <TextInput value={form.last_name} onChange={(e) => set("last_name", e.target.value)} />
            </Field>
          </div>
          <Field label={t("settings.f_city")}>
            <TextInput value={form.location} onChange={(e) => set("location", e.target.value)} />
          </Field>
          <Field label={t("settings.f_bio")}>
            <textarea rows={3} value={form.bio} onChange={(e) => set("bio", e.target.value)} className={inputClass} />
            {profile && (
              <div className="mt-2">
                <BioAssistant profile={profile} onUse={(bio) => set("bio", bio)} />
              </div>
            )}
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Instagram">
              <TextInput placeholder="@usuario" value={form.instagram} onChange={(e) => set("instagram", e.target.value)} />
            </Field>
            <Field label={t("settings.f_phone")}>
              <TextInput type="tel" placeholder="+34 ..." value={form.phone} onChange={(e) => set("phone", e.target.value)} />
            </Field>
          </div>
          <Field label={t("settings.f_languages")} hint={t("settings.f_languages_hint")}>
            <TextInput placeholder={t("settings.languages_ph")} value={form.languages} onChange={(e) => set("languages", e.target.value)} />
          </Field>
          <Field label={t("settings.f_music")} hint={t("settings.f_music_hint")}>
            <TextInput placeholder={t("settings.music_ph")} value={form.music} onChange={(e) => set("music", e.target.value)} />
          </Field>
          <Field label={t("settings.f_video")} hint={t("settings.f_video_hint")}>
            <TextInput placeholder="https://..." value={form.intro_video_url} onChange={(e) => set("intro_video_url", e.target.value)} />
          </Field>
          {msg && <p className={`text-sm ${msg.includes("✓") ? "text-emerald-500" : "text-red-500"}`}>{msg}</p>}
          <Button disabled={saving} onClick={save}>{saving ? t("settings.saving") : t("settings.save_changes")}</Button>
        </div>
      </section>

      {/* Situación actual + preferencias */}
      <section className={cardClass}>
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="text-sm font-semibold">{t("settings.situation")}</h2>
            <p className="text-sm text-zinc-500 dark:text-zinc-400">
              {profile?.role ? roleLabel(profile.role) : "—"}
            </p>
          </div>
          <Button variant="secondary" onClick={() => setRoleModal(true)}>
            <RefreshCcw size={16} />
            {t("settings.change")}
          </Button>
        </div>
        <Link to="/app/settings/preferences"
          className="mt-3 flex items-center justify-between rounded-xl border border-zinc-200 px-4 py-3 text-sm font-medium transition hover:border-brand-300 hover:bg-brand-50/50 dark:border-zinc-700 dark:hover:bg-brand-500/5">
          <span className="flex items-center gap-2">
            <SlidersHorizontal size={16} className="text-brand-500" />
            {profile?.role === "room_provider" ? t("settings.edit_listing") : t("settings.edit_prefs_long")}
          </span>
          <ChevronRight size={16} className="text-zinc-400" />
        </Link>
      </section>

      {/* Gestión del anuncio (solo ofrezco habitación) */}
      {profile?.role === "room_provider" && (
        <section className={cardClass}>
          <h2 className="mb-1 flex items-center gap-2 text-sm font-semibold">
            <DoorOpen size={16} className="text-brand-500" /> {t("settings.rooms_title")}
          </h2>
          <RoomsManager />

          <div className="mt-4 border-t border-zinc-200 pt-4 dark:border-zinc-800">
            <p className="text-sm font-semibold">{t("settings.found_q")}</p>
            <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
              {t("settings.found_body")}
            </p>
            {foundMsg && <p className="mt-2 text-sm text-emerald-500">{foundMsg}</p>}
            <div className="mt-3 flex flex-wrap gap-2">
              <Button variant="secondary" onClick={handleFoundRoomie}>
                <CircleCheck size={16} /> {t("settings.found_btn")}
              </Button>
              {listingHidden && (
                <Button variant="secondary" onClick={handleRepublish}>
                  <RefreshCcw size={16} /> {t("settings.republish")}
                </Button>
              )}
              <Button variant="secondary" onClick={() => setRemoveListingModal(true)}
                className="!text-red-500">
                <Trash2 size={16} /> {t("settings.delete_listing")}
              </Button>
            </div>
          </div>
        </section>
      )}

      {/* Quién ha visitado tu perfil (ventaja Pro) */}
      <ProfileVisitors />

      {/* Plan / Premium */}
      {(() => {
        const plan = profile?.plan ?? "free";
        const planName = plan === "pro" ? "Pro" : plan === "plus" ? "Plus" : "Free";
        return (
          <Link to="/pricing"
            className={`${cardClass} flex items-center justify-between gap-4 !border-amber-200 transition hover:!border-amber-300 dark:!border-amber-500/30`}>
            <div className="flex items-center gap-3">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-amber-300 to-amber-500 text-white">
                <Crown size={22} />
              </span>
              <div>
                <h2 className="text-sm font-semibold">
                  {plan === "free" ? t("settings.premium") : t("settings.plan_name", { name: planName })}
                </h2>
                <p className="text-sm text-zinc-500 dark:text-zinc-400">
                  {plan === "free" ? t("settings.premium_desc") : t("settings.manage_plan")}
                </p>
              </div>
            </div>
            <ChevronRight size={18} className="text-zinc-400" />
          </Link>
        );
      })()}

      {/* Descubrimiento: quién te ha dado like + favoritos */}
      <div className="grid grid-cols-2 gap-3">
        <Link to="/app/likes" className={`${cardClass} flex flex-col items-start gap-2`}>
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand-50 text-brand-500 dark:bg-brand-500/10">
            <Heart size={20} fill="currentColor" />
          </span>
          <span className="text-sm font-semibold">{t("settings.liked_you")}</span>
        </Link>
        <Link to="/app/favorites" className={`${cardClass} flex flex-col items-start gap-2`}>
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand-50 text-brand-500 dark:bg-brand-500/10">
            <Heart size={20} fill="currentColor" />
          </span>
          <span className="text-sm font-semibold">{t("settings.my_likes")}</span>
        </Link>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Link to="/app/top" className={`${cardClass} flex flex-col items-start gap-2`}>
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand-50 text-brand-500 dark:bg-brand-500/10"><Sparkles size={20} /></span>
          <span className="text-sm font-semibold">{t("settings.top_picks")}</span>
        </Link>
        <Link to="/app/quiz" className={`${cardClass} flex flex-col items-start gap-2`}>
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand-50 text-brand-500 dark:bg-brand-500/10"><Sparkles size={20} /></span>
          <span className="text-sm font-semibold">{t("settings.quiz")}</span>
        </Link>
      </div>

      {/* Compartir mi perfil */}
      {profile && (
        <button
          onClick={async () => {
            const url = `${window.location.origin}/u/${profile.id}`;
            if (navigator.share) { void navigator.share({ title: t("settings.share_native_title"), url }); }
            else { await navigator.clipboard.writeText(url).catch(() => {}); setMsg(t("settings.link_copied")); }
          }}
          className={`${cardClass} flex items-center gap-3 transition hover:border-brand-300`}
        >
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-500 dark:bg-brand-500/10">
            <Share2 size={22} />
          </span>
          <div className="text-left">
            <h2 className="text-sm font-semibold">{t("settings.share_profile")}</h2>
            <p className="text-sm text-zinc-500 dark:text-zinc-400">{t("settings.share_desc")}</p>
          </div>
        </button>
      )}

      {/* Referidos + modo pareja */}
      <SocialCards />

      {/* Verificación de teléfono e identidad */}
      <PhoneVerifyCard />
      <IdVerifyCard />

      {/* Notificaciones del sistema */}
      <section className={`${cardClass} flex items-center justify-between gap-4`}>
        <div className="flex items-center gap-3">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-500 dark:bg-brand-500/10 dark:text-brand-400">
            <Bell size={22} />
          </span>
          <div>
            <h2 className="text-sm font-semibold">{t("settings.notifications")}</h2>
            <p className="text-sm text-zinc-500 dark:text-zinc-400">
              {notifPerm === "granted"
                ? t("settings.notif_on")
                : notifPerm === "denied"
                  ? t("settings.notif_denied")
                  : t("settings.notif_default")}
            </p>
          </div>
        </div>
        {notifPerm === "default" && (
          <Button variant="secondary"
            onClick={() => {
              void subscribeToPush().finally(() =>
                setNotifPerm(typeof Notification !== "undefined" ? Notification.permission : "unsupported")
              );
            }}>
            {t("settings.activate")}
          </Button>
        )}
      </section>

      {/* No molestar */}
      <section className={cardClass}>
        <div className="flex items-center gap-3">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-zinc-100 text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400">
            <BellOff size={22} />
          </span>
          <div className="flex-1">
            <h2 className="text-sm font-semibold">{t("settings.dnd")}</h2>
            <p className="text-sm text-zinc-500 dark:text-zinc-400">
              {t("settings.dnd_desc")}
            </p>
          </div>
        </div>
        <div className="mt-3">
          <Toggle label={dnd ? t("settings.dnd_on") : t("settings.dnd_off")} checked={dnd} onChange={toggleDnd} />
        </div>
      </section>

      {/* Preferencias de notificaciones y email */}
      <section className={cardClass}>
        <h2 className="mb-3 text-sm font-semibold text-zinc-500 dark:text-zinc-400">{t("settings.what_notify")}</h2>
        <div className="flex flex-col gap-2">
          <Toggle label={t("settings.notif_likes")} checked={profile?.notify_likes ?? true} onChange={(v) => togglePref("notify_likes", v)} />
          <Toggle label={t("settings.notif_msgs")} checked={profile?.notify_messages ?? true} onChange={(v) => togglePref("notify_messages", v)} />
          <Toggle label={t("settings.notif_alerts")} checked={profile?.notify_alerts ?? true} onChange={(v) => togglePref("notify_alerts", v)} />
          <Toggle label={t("settings.notif_email")} checked={profile?.weekly_email ?? false} onChange={(v) => togglePref("weekly_email", v)} />
        </div>
        <Link to="/app/searches" className="mt-3 flex items-center justify-between rounded-xl border border-zinc-200 px-4 py-3 text-sm font-medium transition hover:border-brand-300 dark:border-zinc-700">
          <span className="flex items-center gap-2"><SlidersHorizontal size={16} className="text-brand-500" /> {t("settings.saved_searches")}</span>
          <ChevronRight size={16} className="text-zinc-400" />
        </Link>
      </section>

      {/* Acceso admin */}
      {profile?.is_admin && (
        <Link to="/admin" className={`${cardClass} flex items-center gap-3 transition hover:border-brand-300`}>
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-500 dark:bg-brand-500/10 dark:text-brand-400">
            <ShieldCheck size={22} />
          </span>
          <div>
            <h2 className="text-sm font-semibold">{t("settings.admin_panel")}</h2>
            <p className="text-sm text-zinc-500 dark:text-zinc-400">{t("settings.admin_desc")}</p>
          </div>
        </Link>
      )}

      {/* Apariencia */}
      <section className={cardClass}>
        <h2 className="mb-3 text-sm font-semibold text-zinc-500 dark:text-zinc-400">
          {t("settings.appearance")}
        </h2>
        <div className="flex gap-2">
          {themeOptions.map(({ value, label, icon: Icon }) => (
            <button key={value} onClick={() => setTheme(value)}
              className={`flex flex-1 items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-medium transition ${
                theme === value
                  ? "border-brand-500 bg-brand-50 text-brand-600 dark:bg-brand-500/10 dark:text-brand-400"
                  : "border-zinc-200 text-zinc-600 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-400 dark:hover:bg-zinc-800/60"
              }`}>
              <Icon size={16} />
              {label}
            </button>
          ))}
        </div>
      </section>

      {/* Idioma */}
      <section className={cardClass}>
        <h2 className="mb-3 text-sm font-semibold text-zinc-500 dark:text-zinc-400">
          {t("settings.language")}
        </h2>
        <LanguageSelect />
      </section>

      <div className="flex items-center justify-between">
        <Button variant="ghost" className="!text-red-500" onClick={logout}>
          <LogOut size={16} />
          {t("settings.logout")}
        </Button>
        <button onClick={() => setDeleteModal(true)}
          className="text-xs text-zinc-400 underline-offset-2 hover:text-red-500 hover:underline">
          {t("settings.delete_account")}
        </button>
      </div>


      {/* Modal cambio de situación */}
      <Modal open={roleModal} onClose={() => setRoleModal(false)}>
        <h2 className="text-lg font-bold">{t("settings.role_modal_title")}</h2>
        <p className="mt-2 text-sm text-zinc-500 dark:text-zinc-400">
          {t("settings.role_modal_body", { role: profile?.role ? roleLabel(profile.role) : "" })}
        </p>
        <div className="mt-5 flex gap-3">
          <Button variant="secondary" className="flex-1" onClick={() => setRoleModal(false)}>{t("common.cancel")}</Button>
          <Button className="flex-1" disabled={changingRole} onClick={confirmRoleChange}>
            {changingRole ? t("settings.changing") : t("settings.yes_change")}
          </Button>
        </div>
      </Modal>

      {/* Modal eliminar anuncio (provider) */}
      <Modal open={removeListingModal} onClose={() => setRemoveListingModal(false)}>
        <div className="mb-3 flex items-center gap-2 text-red-500">
          <AlertTriangle size={20} />
          <h2 className="text-lg font-bold">{t("settings.delete_listing")}</h2>
        </div>
        <p className="text-sm text-zinc-500 dark:text-zinc-400">
          {t("settings.remove_listing_body")}
        </p>
        <div className="mt-5 flex gap-3">
          <Button variant="secondary" className="flex-1" onClick={() => setRemoveListingModal(false)}>{t("common.cancel")}</Button>
          <Button className="flex-1 !bg-red-500 hover:!bg-red-600" onClick={confirmRemoveListing}>
            {t("settings.delete_listing")}
          </Button>
        </div>
      </Modal>

      {/* Modal eliminar cuenta */}
      <Modal open={deleteModal} onClose={() => setDeleteModal(false)}>
        <div className="mb-3 flex items-center gap-2 text-red-500">
          <AlertTriangle size={20} />
          <h2 className="text-lg font-bold">{t("settings.delete_account_title")}</h2>
        </div>
        <p className="text-sm text-zinc-500 dark:text-zinc-400">
          {t("settings.delete_account_body")}
        </p>
        <div className="mt-5 flex gap-3">
          <Button variant="secondary" className="flex-1" onClick={() => setDeleteModal(false)}>{t("common.cancel")}</Button>
          <Button className="flex-1 !bg-red-500 hover:!bg-red-600" disabled={deleting} onClick={confirmDeleteAccount}>
            {deleting ? t("settings.deleting") : t("settings.delete_forever")}
          </Button>
        </div>
      </Modal>
    </div>
  );
}
