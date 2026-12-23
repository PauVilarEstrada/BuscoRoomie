import { lazy, Suspense, useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useSearchParams } from "react-router";
import {
  ArrowLeft, ShieldCheck, LayoutDashboard, Users, BadgeCheck, Flag, MousePointerClick,
  MapPin, UserCog, LifeBuoy, Bug, Fingerprint, ShieldAlert, GraduationCap, Gauge, Globe, type LucideIcon,
} from "lucide-react";
import Logo from "../../components/ui/Logo";
import { card } from "../../components/admin/AdminUi";
import { getOverview, type AdminOverview } from "../../services/adminService";
import { useProfileStore } from "../../stores/profileStore";

const SummarySection = lazy(() => import("./sections/SummarySection"));
const UsersSection = lazy(() => import("./sections/UsersSection"));
const VerificationsSection = lazy(() => import("./sections/VerificationsSection"));
const ReportsSection = lazy(() => import("./sections/ReportsSection"));
const SupportSection = lazy(() => import("./sections/SupportSection"));
const ActivitySection = lazy(() => import("./sections/ActivitySection"));
const ConnectionsSection = lazy(() => import("./sections/ConnectionsSection"));
const AdminsSection = lazy(() => import("./sections/AdminsSection"));
const ErrorsSection = lazy(() => import("./sections/ErrorsSection"));
const SecuritySection = lazy(() => import("./sections/SecuritySection"));
const FraudSection = lazy(() => import("./sections/FraudSection"));
const AmbassadorsSection = lazy(() => import("./sections/AmbassadorsSection"));
const PerformanceSection = lazy(() => import("./sections/PerformanceSection"));
const WebStatsSection = lazy(() => import("./sections/WebStatsSection"));

type Section =
  | "resumen" | "usuarios" | "verificaciones" | "denuncias" | "soporte"
  | "actividad" | "mapa" | "errores" | "rendimiento" | "visitas" | "seguridad" | "fraude" | "embajadores" | "admins";

const SECTIONS: { id: Section; label: string; icon: LucideIcon }[] = [
  { id: "resumen", label: "adm.sec_summary", icon: LayoutDashboard },
  { id: "usuarios", label: "adm.sec_users", icon: Users },
  { id: "verificaciones", label: "adm.sec_verifications", icon: BadgeCheck },
  { id: "denuncias", label: "adm.sec_reports", icon: Flag },
  { id: "soporte", label: "adm.sec_support", icon: LifeBuoy },
  { id: "actividad", label: "adm.sec_activity", icon: MousePointerClick },
  { id: "mapa", label: "adm.sec_connections", icon: MapPin },
  { id: "errores", label: "Errores", icon: Bug },
  { id: "rendimiento", label: "Rendimiento", icon: Gauge },
  { id: "visitas", label: "Visitas web", icon: Globe },
  { id: "seguridad", label: "Seguridad", icon: Fingerprint },
  { id: "fraude", label: "Antifraude", icon: ShieldAlert },
  { id: "embajadores", label: "Embajadores", icon: GraduationCap },
  { id: "admins", label: "adm.sec_admins", icon: UserCog },
];

const isSection = (s: string | null): s is Section => SECTIONS.some((x) => x.id === s);

/** Panel de administración: navegación y resumen; cada sección carga sus propios datos. */
export default function AdminPanel() {
  const { t } = useTranslation();
  const profile = useProfileStore((s) => s.profile);
  const [params, setParams] = useSearchParams();
  const raw = params.get("s");
  const section: Section = isSection(raw) ? raw : "resumen";
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const isRoot = Boolean((profile as { is_root_admin?: boolean } | null)?.is_root_admin);

  const refresh = useCallback(async () => {
    try {
      setOverview(await getOverview());
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : t("adm.error"));
    }
  }, [t]);
  useEffect(() => {
    void refresh();
  }, [refresh]);

  const badge = (id: Section): number => {
    if (id === "denuncias") return overview?.open_tickets ?? 0;
    if (id === "verificaciones") return overview?.pending_ids ?? 0;
    return 0;
  };

  const views: Record<Section, React.ReactNode> = {
    resumen: <SummarySection overview={overview} />,
    usuarios: <UsersSection overview={overview} onChange={() => void refresh()} />,
    verificaciones: <VerificationsSection overview={overview} onChange={() => void refresh()} />,
    denuncias: <ReportsSection onChange={() => void refresh()} />,
    soporte: <SupportSection />,
    actividad: <ActivitySection overview={overview} />,
    mapa: <ConnectionsSection />,
    errores: <ErrorsSection />,
    rendimiento: <PerformanceSection />,
    visitas: <WebStatsSection />,
    seguridad: <SecuritySection />,
    fraude: <FraudSection />,
    embajadores: <AmbassadorsSection />,
    admins: <AdminsSection isRoot={isRoot} />,
  };

  return (
    <div className="mx-auto min-h-dvh max-w-6xl px-4 py-6">
      <div className="mb-6 flex items-center justify-between">
        <Logo to="/app" />
        <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-3 py-1 text-xs font-bold text-brand-600 dark:bg-brand-500/10 dark:text-brand-300">
          <ShieldCheck size={14} /> {isRoot ? t("adm.admin_root") : t("adm.admin")}
        </span>
      </div>
      <Link to="/app" className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted hover:text-fg">
        <ArrowLeft size={16} /> {t("adm.back_to_app")}
      </Link>
      <h1 className="mb-4 text-2xl font-bold">{t("adm.title")}</h1>

      {error && (
        <p className="mb-4 rounded-xl bg-red-50 p-4 text-sm text-red-600 dark:bg-red-500/10">
          {error} — {t("adm.error_hint")}
        </p>
      )}

      <nav className="mb-6 flex gap-2 overflow-x-auto pb-1" aria-label="Secciones">
        {SECTIONS.map(({ id, label, icon: Icon }) => (
          <button key={id} onClick={() => setParams({ s: id }, { replace: true })}
            aria-current={section === id ? "page" : undefined}
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-semibold transition ${
              section === id ? "bg-brand-600 text-white" : "bg-surface-2 text-muted hover:text-fg"
            }`}>
            <Icon size={16} /> {t(label)}
            {badge(id) > 0 && <span className="ml-1 rounded-full bg-red-500 px-1.5 text-[10px] text-white">{badge(id)}</span>}
          </button>
        ))}
      </nav>

      <Suspense fallback={<div className={`${card} h-40 animate-pulse`} />}>
        {views[section]}
      </Suspense>
    </div>
  );
}
