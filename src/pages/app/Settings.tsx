import { tx } from "../../lib/tx";
import { useTranslation } from "react-i18next";
import { Link, useSearchParams } from "react-router";
import {
  BarChart3, Bell, Calculator, CalendarDays, ChevronRight, FileText, Heart, Palette, Share2,
  ShieldCheck, Sparkles, Star, User, IdCard, GraduationCap, type LucideIcon,
} from "lucide-react";
import CompletenessBar from "../../components/profile/CompletenessBar";
import BadgeShowcase from "../../components/profile/BadgeShowcase";
import ProfileVisitors from "../../components/profile/ProfileVisitors";
import SocialCards from "../../components/social/SocialCards";
import IdVerifyCard from "../../components/verify/IdVerifyCard";
import PhotosSettings from "../../components/settings/PhotosSettings";
import ProfileForm from "../../components/settings/ProfileForm";
import ListingSettings from "../../components/settings/ListingSettings";
import PauseSettings from "../../components/settings/PauseSettings";
import CommuteSettings from "../../components/settings/CommuteSettings";
import NotificationSettings from "../../components/settings/NotificationSettings";
import SecuritySettings from "../../components/settings/SecuritySettings";
import AppearanceSettings from "../../components/settings/AppearanceSettings";
import AccountActions from "../../components/settings/AccountActions";
import { useProfileStore } from "../../stores/profileStore";

type Tab = "perfil" | "actividad" | "avisos" | "cuenta" | "app";

const TABS: { id: Tab; label: string; icon: LucideIcon }[] = [
  { id: "perfil", label: tx("Perfil"), icon: User },
  { id: "actividad", label: tx("Actividad"), icon: Heart },
  { id: "avisos", label: tx("Avisos"), icon: Bell },
  { id: "cuenta", label: tx("Seguridad"), icon: ShieldCheck },
  { id: "app", label: tx("App"), icon: Palette },
];

const isTab = (s: string | null): s is Tab => TABS.some((x) => x.id === s);

function Shortcut({ to, icon: Icon, label, desc }: { to: string; icon: LucideIcon; label: string; desc?: string }) {
  return (
    <Link to={to} className="flex items-center gap-3 px-4 py-3 transition hover:bg-surface-2">
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-500/10 dark:text-brand-300"><Icon size={18} /></span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold">{label}</span>
        {desc && <span className="block truncate text-xs text-muted">{desc}</span>}
      </span>
      <ChevronRight size={16} className="text-subtle" />
    </Link>
  );
}

/** Ajustes agrupados en pestañas para que cada pantalla sea corta y fácil. */
export default function Settings() {
  const { t } = useTranslation();
  const profile = useProfileStore((s) => s.profile);
  const [params, setParams] = useSearchParams();
  const raw = params.get("tab");
  const tab: Tab = isTab(raw) ? raw : "perfil";
  const provider = profile?.role === "room_provider";

  async function shareProfile() {
    if (!profile) return;
    const url = `${window.location.origin}/s/${profile.id}`;
    if (navigator.share) {
      await navigator.share({ title: t("settings.share_native_title"), url }).catch(() => undefined);
      return;
    }
    await navigator.clipboard.writeText(url).catch(() => undefined);
  }

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-bold">{tx("Tu perfil")}</h1>

      <nav className="-mx-1 flex gap-1 overflow-x-auto px-1 pb-1" aria-label={tx("Secciones de ajustes")}>
        {TABS.map(({ id, label, icon: Icon }) => (
          <button key={id} onClick={() => setParams({ tab: id }, { replace: true })} aria-current={tab === id ? "page" : undefined}
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-semibold transition ${
              tab === id ? "bg-fg text-canvas" : "bg-surface-2 text-muted hover:text-fg"
            }`}>
            <Icon size={15} /> {label}
          </button>
        ))}
      </nav>

      {tab === "perfil" && (
        <>
          <CompletenessBar profile={profile} />
          <PhotosSettings />
          <ProfileForm />
          <ListingSettings />
          {!provider && <CommuteSettings />}
          <PauseSettings />
          <BadgeShowcase profile={profile} />
        </>
      )}

      {tab === "actividad" && (
        <>
          <div className="card divide-y divide-line overflow-hidden p-0">
            {provider && <Shortcut to="/app/stats" icon={BarChart3} label={t("settings.stats")} desc={tx("Visitas, likes y verificación del piso")} />}
            <Shortcut to="/app/applications" icon={FileText} label={t("settings.applications")} desc={provider ? tx("Solicitudes recibidas") : tx("Tus solicitudes enviadas")} />
            <Shortcut to="/app/visits" icon={CalendarDays} label={tx("Mis visitas")} desc={tx("Calendario con recordatorios")} />
            <Shortcut to="/app/likes" icon={Heart} label={t("settings.liked_you")} />
            <Shortcut to="/app/favorites" icon={Star} label={t("settings.my_likes")} />
            <Shortcut to="/app/top" icon={Sparkles} label={t("settings.top_picks")} />
            <Shortcut to="/app/quiz" icon={Sparkles} label={t("settings.quiz")} />
            <Shortcut to="/app/calculator" icon={Calculator} label={t("settings.calculator")} desc={t("settings.calc_desc")} />
            <Shortcut to="/app/contract" icon={FileText} label={tx("Contrato y entrada")} desc={tx("Modelo de contrato y checklist")} />
            {!provider && <Shortcut to="/app/ficha" icon={IdCard} label={tx("Ficha de convivencia (PDF)")} desc={tx("Preséntate al casero con tu perfil y verificaciones")} />}
          </div>
          <SocialCards />
          <div className="card overflow-hidden p-0"><Shortcut to="/embajadores" icon={GraduationCap} label={tx("Embajadores universitarios")} desc={tx("Ayuda a tu universidad y gana Boosts")} /></div>
          {profile && (
            <button onClick={() => void shareProfile()} className="card flex items-center gap-3 p-4 text-left transition hover:border-brand-300">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-500/10 dark:text-brand-300"><Share2 size={20} /></span>
              <span>
                <span className="block text-sm font-semibold">{t("settings.share_profile")}</span>
                <span className="block text-xs text-muted">{t("settings.share_desc")}</span>
              </span>
            </button>
          )}
          <ProfileVisitors />
        </>
      )}

      {tab === "avisos" && <NotificationSettings />}

      {tab === "cuenta" && (
        <>
          <IdVerifyCard />
          <SecuritySettings />
          {profile?.is_admin && <div className="card overflow-hidden p-0"><Shortcut to="/admin" icon={ShieldCheck} label={t("settings.admin_panel")} desc={t("settings.admin_desc")} /></div>}
          <AccountActions />
        </>
      )}

      {tab === "app" && <AppearanceSettings />}
    </div>
  );
}
