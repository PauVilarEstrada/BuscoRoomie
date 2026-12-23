import { tx } from "../../lib/tx";
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { Bell, Heart, Flame, MessageCircle, Mail, Star, Search, ThumbsUp, FileCheck, Sparkles, CalendarClock, BadgeCheck, Users, Home, MapPin, GraduationCap } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import {
  fetchNotifications, markAllRead, subscribeToNotifications,
} from "../../services/notificationService";
import { useProfileStore } from "../../stores/profileStore";
import type { AppNotification, NotificationType } from "../../types/db";

const META: Record<NotificationType, { icon: typeof Bell; text: string }> = {
  like_received: { icon: Heart, text: tx("Has recibido un like") },
  new_match: { icon: Flame, text: tx("¡Nuevo match! Ya podéis hablar") },
  new_message: { icon: MessageCircle, text: tx("Te han escrito un mensaje") },
  direct_request: { icon: Mail, text: tx("Alguien ha abierto un chat contigo") },
  search_alert: { icon: Search, text: tx("Nueva habitación que encaja con tu búsqueda") },
  review_received: { icon: ThumbsUp, text: tx("Has recibido una reseña") },
  application_update: { icon: FileCheck, text: tx("Han respondido a tu solicitud") },
  plan_activated: { icon: Sparkles, text: tx("Novedades en tu cuenta") },
  visit_reminder: { icon: CalendarClock, text: tx("Tienes una visita pronto") },
  visit_update: { icon: CalendarClock, text: tx("Hay novedades en una visita") },
  listing_verified: { icon: BadgeCheck, text: tx("Tu piso ya está verificado") },
  squad_invite: { icon: Users, text: tx("Te han invitado a buscar piso juntos") },
  weekly_summary: { icon: Sparkles, text: tx("Tu resumen semanal") },
  listing_check: { icon: Home, text: tx("¿Tu habitación sigue disponible? Confírmalo") },
  listing_expired: { icon: Home, text: tx("Hemos ocultado tu anuncio") },
  waitlist_open: { icon: MapPin, text: tx("¡Convivo ya está en tu ciudad!") },
  ambassador_update: { icon: GraduationCap, text: tx("Novedades del programa de embajadores") },
};

/** Destino de los avisos que no abren un chat. */
const LINKS: Partial<Record<NotificationType, string>> = {
  listing_check: "/app/settings?tab=perfil",
  listing_expired: "/app/settings?tab=perfil",
  listing_verified: "/app/stats",
  application_update: "/app/applications",
  ambassador_update: "/embajadores",
  like_received: "/app/likes",
  search_alert: "/app/feed",
};

/** Texto e icono de una notificación, resaltando los Super Like. */
function metaOf(n: AppNotification): { icon: typeof Bell; text: string } {
  if (n.type === "like_received" && String((n.payload as Record<string, unknown>).super) === "true") {
    return { icon: Star, text: tx("⭐ ¡Alguien te ha dado un SUPER like!") };
  }
  return META[n.type] ?? { icon: Bell, text: tx("Tienes un aviso nuevo") };
}

function timeAgo(iso: string): string {
  const mins = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  if (mins < 1) return "ahora";
  if (mins < 60) return tx("hace {{v0}} min", { v0: mins });
  const hours = Math.floor(mins / 60);
  if (hours < 24) return tx("hace {{v0}} h", { v0: hours });
  return tx("hace {{v0}} d", { v0: Math.floor(hours / 24) });
}

export default function NotificationBell() {
  const profile = useProfileStore((s) => s.profile);
  const [items, setItems] = useState<AppNotification[]>([]);
  const [open, setOpen] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);

  const unread = items.filter((n) => !n.read).length;

  useEffect(() => {
    if (!profile) return;
    const dnd = profile.dnd || Boolean(profile.dnd_until && new Date(profile.dnd_until) > new Date());
    let known = new Set<string>();
    const load = async (notify: boolean) => {
      const list = await fetchNotifications().catch(() => null);
      if (!list) return;
      const fresh = list.filter((n) => !n.read && !known.has(n.id));
      known = new Set(list.map((n) => n.id));
      setItems(list);
      // Aviso del sistema (PWA) si la pestaña no está visible y no hay "No molestar"
      if (!notify || dnd || typeof Notification === "undefined" || Notification.permission !== "granted" || !document.hidden) return;
      fresh.slice(0, 1).forEach((n) => {
        try {
          new Notification("Convivo", { body: metaOf(n).text, icon: "/icons/icon-192.png", tag: n.id });
        } catch {
          /* algunos navegadores exigen service worker */
        }
      });
    };
    void load(false);
    return subscribeToNotifications(() => void load(true));
  }, [profile]);

  // Cerrar al hacer clic fuera
  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      if (!panelRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, [open]);

  function toggle() {
    const next = !open;
    setOpen(next);
    if (next && unread > 0 && profile) {
      void markAllRead();
      setItems((prev) => prev.map((n) => ({ ...n, read: true })));
    }
  }

  return (
    <div className="relative" ref={panelRef}>
      <button onClick={toggle} aria-label={tx("Notificaciones")}
        className="relative grid h-10 w-10 place-items-center rounded-full text-muted transition hover:bg-surface-2 hover:text-fg">
        <Bell size={19} />
        {unread > 0 && (
          <span className="absolute -top-0.5 -right-0.5 grid h-4.5 min-w-4.5 place-items-center rounded-full bg-accent-500 px-1 text-[10px] font-bold text-white ring-2 ring-surface">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.98 }}
            transition={{ duration: 0.15 }}
            className="absolute right-0 z-40 mt-2 w-[min(22rem,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-line bg-surface shadow-[var(--shadow-pop)]"
          >
            <div className="border-b border-line px-4 py-3 text-sm font-bold">
              {tx("Notificaciones")}
            </div>
            <div className="max-h-96 overflow-y-auto">
              {items.length === 0 ? (
                <p className="px-4 py-8 text-center text-sm text-subtle">
                  {tx("Nada por aquí todavía")}
                </p>
              ) : (
                items.map((n) => {
                  const { icon: Icon, text } = metaOf(n);
                  const link = n.payload.match_id ? `/app/messages/${n.payload.match_id}` : (LINKS[n.type] ?? "/app/match");
                  return (
                    <Link key={n.id} to={link} onClick={() => setOpen(false)}
                      className="flex items-start gap-3 px-4 py-3 transition hover:bg-surface-2/60">
                      <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-full bg-brand-50 text-brand-500 dark:bg-brand-500/10 dark:text-brand-400">
                        <Icon size={15} />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm">{text}</span>
                        <span className="text-xs text-subtle">{timeAgo(n.created_at)}</span>
                      </span>
                    </Link>
                  );
                })
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
