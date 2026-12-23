import { tx } from "../../lib/tx";
import { useEffect, useState } from "react";
import { Link, NavLink, useLocation, useNavigate, useOutlet } from "react-router";
import { useTranslation } from "react-i18next";
import { AnimatePresence, motion } from "framer-motion";
import { Flame, Heart, LayoutGrid, LifeBuoy, MapPin, MessageCircle, Moon, ShieldCheck, Sun, UserRound } from "lucide-react";
import Logo from "../ui/Logo";
import Avatar from "../ui/Avatar";
import NotificationBell from "../notifications/NotificationBell";
import AdSlot from "../ui/AdSlot";
import SupportChat, { openSupport } from "../support/SupportChat";
import StatusBanners from "./StatusBanners";
import IncomingCall from "../chat/IncomingCall";
import { useThemeStore } from "../../stores/themeStore";
import { touchActive } from "../../lib/presence";
import { onSignal } from "../../lib/realtime";
import { getUnreadCounts } from "../../services/chatService";
import { applyReferral } from "../../services/socialService";
import { recordLogin } from "../../services/analyticsService";
import { useProfileStore } from "../../stores/profileStore";

const ACTIVITY_PING_MS = 120_000;
const BADGE_MAX = 9;
const PAGE_ENTER_Y = 8;
const PAGE_FADE_S = 0.16;

const TABS = [
  { to: "/app/match", key: "nav.match", label: tx("RoomMatch"), icon: Flame },
  { to: "/app/feed", key: "nav.feed", label: tx("Explorar"), icon: LayoutGrid },
  { to: "/app/map", key: "nav.map", label: tx("Mapa"), icon: MapPin },
  { to: "/app/messages", key: "nav.messages", label: tx("Mensajes"), icon: MessageCircle },
  { to: "/app/settings", key: "nav.settings", label: tx("Perfil"), icon: UserRound },
];

function Badge({ n }: { n: number }) {
  if (n <= 0) return null;
  return (
    <span className="absolute -right-2 -top-1.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-accent-500 px-1 text-[10px] font-bold text-white ring-2 ring-surface">
      {n > BADGE_MAX ? `${BADGE_MAX}+` : n}
    </span>
  );
}

export default function AppLayout() {
  const { t } = useTranslation();
  const { theme, toggleTheme } = useThemeStore();
  const location = useLocation();
  const outlet = useOutlet();
  const navigate = useNavigate();
  const profile = useProfileStore((s) => s.profile);
  const [unreadTotal, setUnreadTotal] = useState(0);

  const inMessages = location.pathname.startsWith("/app/messages");
  const inConversation = /^\/app\/messages\/.+/.test(location.pathname); // eslint-disable-line ts-patterns/require-regex-example -- "/app/messages/abc" sí, "/app/messages" no
  const fullBleed = inMessages || location.pathname.startsWith("/app/map");

  // Actividad (activo ahora) + registro de conexión
  useEffect(() => {
    void recordLogin(profile?.location);
    touchActive();
    const onFocus = () => touchActive();
    window.addEventListener("focus", onFocus);
    const timer = window.setInterval(touchActive, ACTIVITY_PING_MS);
    return () => {
      window.removeEventListener("focus", onFocus);
      window.clearInterval(timer);
    };
  }, [profile?.location]);

  // Invitaciones pendientes tras registrarse (grupo, pareja o referido)
  useEffect(() => {
    const join = sessionStorage.getItem("br-join-token");
    if (join) {
      sessionStorage.removeItem("br-join-token");
      navigate(`/join/${join}`);
      return;
    }
    const pair = sessionStorage.getItem("br-pair-token");
    if (pair) {
      sessionStorage.removeItem("br-pair-token");
      navigate(`/pair/${pair}`);
      return;
    }
    const ref = sessionStorage.getItem("br-ref");
    if (ref) {
      sessionStorage.removeItem("br-ref");
      void applyReferral(ref);
    }
  }, [navigate]);

  useEffect(() => {
    if (!inMessages) window.scrollTo({ top: 0 });
  }, [location.pathname, inMessages]);

  // Mensajes sin leer: al cargar y cada vez que llega una señal
  useEffect(() => {
    const load = async () => {
      const counts = await getUnreadCounts().catch(() => new Map<string, number>());
      setUnreadTotal([...counts.values()].reduce((a, b) => a + b, 0));
    };
    void load();
    return onSignal(() => void load());
  }, [location.pathname]);

  const tabs = profile?.is_admin ? [...TABS, { to: "/admin", key: "nav.admin", label: tx("Admin"), icon: ShieldCheck }] : TABS;

  return (
    <div className="flex min-h-dvh bg-canvas">
      {!inConversation && <SupportChat fab="desktop" />}
      <IncomingCall />

      {/* Barra lateral — tablet y escritorio */}
      <aside className="sticky top-0 hidden h-dvh w-[76px] print:!hidden shrink-0 flex-col items-center border-r border-line bg-surface py-5 md:flex xl:w-64 xl:items-stretch xl:px-4">
        <div className="mb-8 xl:px-2">
          <span className="xl:hidden"><Logo to="/app" compact /></span>
          <span className="hidden xl:block"><Logo to="/app" /></span>
        </div>
        <nav className="flex flex-1 flex-col gap-1" aria-label={tx("Principal")}>
          {tabs.map(({ to, key, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              title={t(key, label)}
              className={({ isActive }) =>
                `group flex h-12 items-center gap-3.5 rounded-xl px-3.5 text-[15px] font-medium transition ${isActive ? "bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-200" : "text-muted hover:bg-surface-2 hover:text-fg"}`
              }
            >
              <span className="relative">
                <Icon size={22} />
                {to === "/app/messages" && <Badge n={unreadTotal} />}
              </span>
              <span className="hidden xl:inline">{t(key, label)}</span>
            </NavLink>
          ))}
        </nav>
        <div className="flex flex-col gap-1">
          <button onClick={toggleTheme} title={tx("Cambiar tema")} className="flex h-12 items-center gap-3.5 rounded-xl px-3.5 text-[15px] font-medium text-muted transition hover:bg-surface-2 hover:text-fg">
            {theme === "dark" ? <Sun size={22} /> : <Moon size={22} />}
            <span className="hidden xl:inline">{theme === "dark" ? t("settings.theme_light", "Modo claro") : t("settings.theme_dark", "Modo oscuro")}</span>
          </button>
          {profile && (
            <Link to="/app/settings" className="mt-2 flex items-center gap-3 rounded-xl p-2 transition hover:bg-surface-2">
              <Avatar name={profile.name} photos={profile.photos} size="sm" />
              <span className="hidden min-w-0 xl:block">
                <span className="block truncate text-sm font-semibold">{profile.name}</span>
                <span className="block truncate text-xs text-subtle">{tx("Ver perfil")}</span>
              </span>
            </Link>
          )}
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Cabecera móvil (no en la bandeja ni en el chat, que tienen la suya) */}
        {!inMessages && (
          <header className="pt-safe sticky top-0 z-20 border-b print:hidden border-line bg-surface/85 backdrop-blur-xl md:hidden">
            <div className="flex h-14 items-center justify-between px-4">
              <Logo to="/app" />
              <div className="flex items-center">
                <NavLink to="/app/favorites" aria-label={tx("Favoritos")} className={({ isActive }) => `grid h-10 w-10 place-items-center rounded-full transition hover:bg-surface-2 ${isActive ? "text-accent-500" : "text-muted"}`}>
                  <Heart size={20} />
                </NavLink>
                <button onClick={openSupport} aria-label={tx("Ayuda")} className="grid h-10 w-10 place-items-center rounded-full text-muted transition hover:bg-surface-2">
                  <LifeBuoy size={20} />
                </button>
                <NotificationBell />
              </div>
            </div>
          </header>
        )}

        {/* Acciones superiores en escritorio */}
        {!fullBleed && (
          <div className="sticky top-0 z-20 hidden items-center justify-end gap-1 px-8 pt-5 md:flex print:!hidden">
            <NavLink to="/app/favorites" aria-label={tx("Favoritos")} className={({ isActive }) => `grid h-10 w-10 place-items-center rounded-full transition hover:bg-surface-2 ${isActive ? "text-accent-500" : "text-muted"}`}>
              <Heart size={20} />
            </NavLink>
            <NotificationBell />
          </div>
        )}

        <div className="flex flex-1 justify-center gap-6">
          <main className={fullBleed ? "w-full min-w-0" : "w-full min-w-0 max-w-3xl px-4 pb-28 pt-4 md:px-6 md:pb-10"}>
            {inMessages ? (
              outlet
            ) : (
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={location.pathname}
                  initial={{ opacity: 0, y: PAGE_ENTER_Y }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: PAGE_FADE_S, ease: "easeOut" }}
                >
                  <StatusBanners />
                  {outlet}
                </motion.div>
              </AnimatePresence>
            )}
          </main>
          {!fullBleed && (
            <aside className="hidden w-44 shrink-0 pr-4 pt-4 2xl:block">
              <div className="sticky top-20"><AdSlot slot="sidebar" format="vertical" className="h-[600px] w-full" /></div>
            </aside>
          )}
        </div>

        {/* Barra inferior — móvil (oculta dentro de una conversación) */}
        {!inConversation && (
          <nav aria-label={tx("Principal")} className="pb-safe fixed inset-x-0 bottom-0 z-30 print:hidden border-t border-line bg-surface/90 backdrop-blur-xl md:hidden">
            <div className="grid h-16 grid-cols-5">
              {TABS.map(({ to, key, label, icon: Icon }) => (
                <NavLink
                  key={to}
                  to={to}
                  className={({ isActive }) => `flex flex-col items-center justify-center gap-1 text-[11px] font-medium transition ${isActive ? "text-brand-600 dark:text-brand-300" : "text-subtle"}`}
                >
                  {({ isActive }) => (
                    <>
                      <span className={`relative grid h-8 w-12 place-items-center rounded-full transition ${isActive ? "bg-brand-50 dark:bg-brand-500/15" : ""}`}>
                        <Icon size={21} />
                        {to === "/app/messages" && <Badge n={unreadTotal} />}
                      </span>
                      {t(key, label)}
                    </>
                  )}
                </NavLink>
              ))}
            </div>
          </nav>
        )}
      </div>
    </div>
  );
}
