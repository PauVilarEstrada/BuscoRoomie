import { useEffect, useState } from "react";
import { NavLink, useLocation, useOutlet, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { AnimatePresence, motion } from "framer-motion";
import { Flame, LayoutGrid, MapPin, MessageCircle, UserRound, Sun, Moon, ShieldCheck, Heart } from "lucide-react";
import Logo from "../ui/Logo";
import NotificationBell from "../notifications/NotificationBell";
import AdSlot from "../ui/AdSlot";
import SupportChat from "../support/SupportChat";
import { useThemeStore } from "../../stores/themeStore";
import { touchActive } from "../../lib/presence";
import { getUnreadCounts } from "../../services/chatService";
import { applyReferral } from "../../services/socialService";
import { recordLogin } from "../../services/analyticsService";
import { useProfileStore } from "../../stores/profileStore";

const baseTabs = [
  { to: "/app/match", key: "nav.match", icon: Flame },
  { to: "/app/feed", key: "nav.feed", icon: LayoutGrid },
  { to: "/app/map", key: "nav.map", icon: MapPin },
  { to: "/app/messages", key: "nav.messages", icon: MessageCircle },
  { to: "/app/settings", key: "nav.settings", icon: UserRound },
];
/** Pestaña extra visible SOLO para administradores. */
const adminTab = { to: "/admin", key: "Admin", icon: ShieldCheck };

export default function AppLayout() {
  const { t } = useTranslation();
  const { theme, toggleTheme } = useThemeStore();
  const location = useLocation();
  const outlet = useOutlet();
  const navigate = useNavigate();

  // Pestañas: la de admin solo aparece si el perfil es administrador
  const profile = useProfileStore((s) => s.profile);
  const tabs = profile?.is_admin ? [...baseTabs, adminTab] : baseTabs;

  // Heartbeat de actividad (activo ahora / recientemente) + registro de conexión
  useEffect(() => {
    void recordLogin();
    touchActive();
    const onFocus = () => touchActive();
    window.addEventListener("focus", onFocus);
    const t = setInterval(touchActive, 120_000);
    return () => { window.removeEventListener("focus", onFocus); clearInterval(t); };
  }, []);

  // Auto-continuar invitaciones pendientes tras registrarse (grupo o pareja)
  useEffect(() => {
    const join = sessionStorage.getItem("br-join-token");
    if (join) { sessionStorage.removeItem("br-join-token"); navigate(`/join/${join}`); return; }
    const pair = sessionStorage.getItem("br-pair-token");
    if (pair) { sessionStorage.removeItem("br-pair-token"); navigate(`/pair/${pair}`); return; }
    const ref = sessionStorage.getItem("br-ref");
    if (ref) { sessionStorage.removeItem("br-ref"); void applyReferral(ref); }
  }, [navigate]);

  // Al cambiar de vista: subir arriba
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [location.pathname]);

  // Total de mensajes sin leer (badge en la pestaña Mensajes)
  const [unreadTotal, setUnreadTotal] = useState(0);
  useEffect(() => {
    const load = () =>
      getUnreadCounts().then((m) => setUnreadTotal([...m.values()].reduce((a, b) => a + b, 0))).catch(() => {});
    void load();
    const t = setInterval(load, 60_000);
    window.addEventListener("focus", load);
    return () => { clearInterval(t); window.removeEventListener("focus", load); };
  }, [location.pathname]);

  const linkClass = (isActive: boolean, vertical: boolean) =>
    [
      "flex items-center gap-3 rounded-xl transition-colors",
      vertical
        ? "flex-col gap-1 px-3 py-1.5 text-[11px] font-medium"
        : "px-4 py-2.5 text-sm font-medium",
      isActive
        ? "text-brand-500 dark:text-brand-400" + (vertical ? "" : " bg-brand-50 dark:bg-brand-500/10")
        : "text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100" +
          (vertical ? "" : " hover:bg-zinc-100 dark:hover:bg-zinc-800/60"),
    ].join(" ");

  return (
    <div className="flex min-h-dvh">
      {/* Chatbot de soporte (disponible en toda la app) */}
      <SupportChat />
      {/* Sidebar — tablet / desktop */}
      <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col border-r border-zinc-200 bg-white p-4 md:flex dark:border-zinc-800 dark:bg-zinc-900">
        <div className="mb-8 px-2">
          <Logo to="/app" />
        </div>
        <nav className="flex flex-1 flex-col gap-1">
          {tabs.map(({ to, key, icon: Icon }) => (
            <NavLink key={to} to={to} className={({ isActive }) => linkClass(isActive, false)}>
              <span className="relative">
                <Icon size={20} />
                {to === "/app/messages" && unreadTotal > 0 && (
                  <span className="absolute -top-1.5 -right-2 grid h-4 min-w-4 place-items-center rounded-full bg-brand-500 px-1 text-[9px] font-bold text-white">
                    {unreadTotal > 9 ? "9+" : unreadTotal}
                  </span>
                )}
              </span>
              {t(key)}
            </NavLink>
          ))}
        </nav>
        <button
          onClick={toggleTheme}
          className="flex items-center gap-3 rounded-xl px-4 py-2.5 text-sm font-medium text-zinc-500 transition-colors hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800/60 dark:hover:text-zinc-100"
        >
          {theme === "dark" ? <Sun size={20} /> : <Moon size={20} />}
          {theme === "dark" ? t("settings.theme_light") : t("settings.theme_dark")}
        </button>
      </aside>

      {/* Contenido */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Header móvil: logo + campana + tema */}
        <header className="sticky top-0 z-20 flex items-center justify-between border-b border-zinc-200 bg-white/80 px-4 py-3 backdrop-blur md:hidden dark:border-zinc-800 dark:bg-zinc-900/80">
          <Logo to="/app" />
          <div className="flex items-center gap-1">
            <NavLink to="/app/favorites" aria-label="Mis likes"
              className={({ isActive }) => "grid h-9 w-9 place-items-center rounded-full hover:bg-zinc-100 dark:hover:bg-zinc-800 " + (isActive ? "text-brand-500" : "text-zinc-500 dark:text-zinc-400")}>
              <Heart size={18} />
            </NavLink>
            <NotificationBell />
            <button
              onClick={toggleTheme}
              aria-label="Cambiar tema"
              className="grid h-9 w-9 place-items-center rounded-full text-zinc-500 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800"
            >
              {theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
            </button>
          </div>
        </header>

        {/* Barra superior desktop: likes + campana arriba a la derecha */}
        <div className="sticky top-0 z-20 hidden items-center justify-end gap-1 px-6 pt-4 md:flex">
          <NavLink to="/app/favorites" aria-label="Mis likes"
            className={({ isActive }) => "grid h-9 w-9 place-items-center rounded-full hover:bg-zinc-100 dark:hover:bg-zinc-800 " + (isActive ? "text-brand-500" : "text-zinc-500 dark:text-zinc-400")}>
            <Heart size={20} />
          </NavLink>
          <NotificationBell />
        </div>

        {/* Contenido + carril de anuncios lateral (desktop grande) */}
        <div className="flex flex-1 justify-center gap-6">
          <main className="w-full min-w-0 max-w-3xl px-4 pt-4 pb-24 md:pb-8">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={location.pathname}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.18, ease: "easeOut" }}
              >
                {outlet}
              </motion.div>
            </AnimatePresence>
          </main>
          <aside className="hidden w-44 shrink-0 pt-4 pr-4 xl:block">
            <div className="sticky top-16 flex flex-col gap-4">
              <AdSlot slot="sidebar" format="vertical" className="h-[600px] w-full" />
            </div>
          </aside>
        </div>

        {/* Bottom nav — solo móvil */}
        <nav className="pb-safe fixed inset-x-0 bottom-0 z-20 flex justify-around border-t border-zinc-200 bg-white/90 px-1 py-1.5 backdrop-blur md:hidden dark:border-zinc-800 dark:bg-zinc-900/90">
          {tabs.map(({ to, key, icon: Icon }) => (
            <NavLink key={to} to={to} className={({ isActive }) => linkClass(isActive, true)}>
              <span className="relative">
                <Icon size={22} />
                {to === "/app/messages" && unreadTotal > 0 && (
                  <span className="absolute -top-1 -right-2 grid h-4 min-w-4 place-items-center rounded-full bg-brand-500 px-1 text-[9px] font-bold text-white">
                    {unreadTotal > 9 ? "9+" : unreadTotal}
                  </span>
                )}
              </span>
              {t(key)}
            </NavLink>
          ))}
        </nav>
      </div>
    </div>
  );
}
