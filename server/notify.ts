/**
 * Entrega de notificaciones fuera de la app: Web Push (estándar del navegador,
 * claves VAPID propias, sin proveedor) y correo (SMTP propio, si se configura).
 *
 * Las notificaciones las crea la base de datos (triggers). Esta capa las
 * recoge con FOR UPDATE SKIP LOCKED (seguro con varias instancias), respeta
 * "No molestar" y las preferencias por tipo, y las marca como entregadas.
 */
import webpush from "web-push";
import { sql } from "./db.js";
import { env } from "./env.js";
import { isMailConfigured, sendMail } from "./mail.js";

const BATCH = 50;
const NOT_FOUND = 404;
const GONE_STATUS = 410;
// La suscripción ya no existe (el usuario desinstaló o revocó el permiso): se borra.
const GONE = [NOT_FOUND, GONE_STATUS];
const PUSH_TTL_S = 86_400;

type Pref = "notify_likes" | "notify_messages" | "notify_alerts" | null;

interface Template {
  pref: Pref;
  email: boolean;
  text: (actor: string, payload: Record<string, unknown>) => { title: string; body: string; url: string };
}

const chat = (p: Record<string, unknown>) => (p.match_id ? `/app/messages/${String(p.match_id)}` : "/app/messages");

/* eslint-disable ts-patterns/no-magic-numbers -- plantillas de texto */
const TEMPLATES: Record<string, Template> = {
  like_received: { pref: "notify_likes", email: false, text: () => ({ title: "Le gustas a alguien", body: "Alguien te ha dado like en RoomMatch. Descubre quién.", url: "/app/likes" }) },
  new_match: { pref: "notify_messages", email: false, text: (a, p) => ({ title: "¡Nuevo match! 🎉", body: a ? `Tú y ${a} os habéis dado like. Ya podéis hablar.` : "Ya podéis hablar.", url: chat(p) }) },
  new_message: { pref: "notify_messages", email: false, text: (a, p) => ({ title: a || "Nuevo mensaje", body: "Te ha escrito un mensaje.", url: chat(p) }) },
  direct_request: { pref: "notify_messages", email: false, text: (a, p) => ({ title: a || "Nuevo chat", body: "Ha abierto un chat contigo.", url: chat(p) }) },
  search_alert: { pref: "notify_alerts", email: true, text: () => ({ title: "Nueva habitación para ti", body: "Hay un anuncio nuevo que encaja con tu búsqueda guardada.", url: "/app/feed" }) },
  review_received: { pref: null, email: false, text: () => ({ title: "Nueva reseña", body: "Alguien ha dejado una reseña en tu perfil.", url: "/app/settings" }) },
  application_update: { pref: "notify_alerts", email: true, text: () => ({ title: "Tu solicitud tiene novedades", body: "Han respondido a tu solicitud de habitación.", url: "/app/applications" }) },
  visit_reminder: { pref: null, email: true, text: (a, p) => ({ title: "Recordatorio de visita", body: `Tienes una visita${a ? ` con ${a}` : ""} ${String(p.when_label ?? "pronto")}.`, url: chat(p) }) },
  visit_update: { pref: "notify_messages", email: false, text: (a, p) => ({ title: "Visita", body: `${a || "Alguien"} ha ${String(p.status_label ?? "actualizado")} la visita.`, url: chat(p) }) },
  listing_verified: { pref: null, email: true, text: () => ({ title: "Piso verificado ✅", body: "Tu anuncio ya muestra la insignia de piso verificado.", url: "/app/settings" }) },
  squad_invite: { pref: null, email: false, text: (a) => ({ title: "Invitación", body: `${a || "Alguien"} quiere buscar piso contigo.`, url: "/app/settings" }) },
  listing_check: { pref: null, email: true, text: () => ({ title: "¿Tu habitación sigue disponible?", body: "Confírmalo con un toque para que tu anuncio siga visible. Si no respondes en 3 días, lo ocultaremos.", url: "/app/settings?tab=perfil#anuncio" }) },
  listing_expired: { pref: null, email: true, text: () => ({ title: "Hemos ocultado tu anuncio", body: "No confirmaste que la habitación sigue disponible. Puedes volver a publicarlo cuando quieras.", url: "/app/settings?tab=perfil#anuncio" }) },
  waitlist_open: { pref: null, email: true, text: (_a, p) => ({ title: `¡Convivo ya está en ${String(p.city ?? "tu ciudad")}!`, body: "Ya puedes encontrar habitación y compañeros de piso en tu ciudad.", url: "/app/match" }) },
  ambassador_update: { pref: null, email: true, text: (_a, p) => ({ title: "Programa de embajadores", body: p.status === "approved" ? "¡Bienvenido al programa de embajadores! Ya puedes compartir tu enlace." : "Hemos revisado tu solicitud de embajador.", url: "/app/ambassadors" }) },
  plan_activated: { pref: null, email: false, text: () => ({ title: "Convivo", body: "Hay novedades en tu cuenta.", url: "/app" }) },
};
/* eslint-enable ts-patterns/no-magic-numbers */

let vapidReady: boolean | null = null;

function pushConfigured(): boolean {
  if (vapidReady !== null) return vapidReady;
  const { VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT } = env();
  vapidReady = Boolean(VAPID_PUBLIC_KEY && VAPID_PRIVATE_KEY);
  if (vapidReady) webpush.setVapidDetails(VAPID_SUBJECT ?? "mailto:soporte@convivo.app", VAPID_PUBLIC_KEY ?? "", VAPID_PRIVATE_KEY ?? "");
  return vapidReady;
}

export async function sendPush(userId: string, message: { title: string; body: string; url: string; tag?: string }): Promise<void> {
  if (!pushConfigured()) return;
  const subs = await sql()<{ id: string; endpoint: string; p256dh: string; auth: string }[]>`
    select id, endpoint, p256dh, auth from public.push_subscriptions where user_id = ${userId}`;
  await Promise.all(
    subs.map(async (s) => {
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(message), { TTL: PUSH_TTL_S });
      } catch (err) {
        const status = (err as { statusCode?: number }).statusCode ?? 0;
        if (GONE.includes(status)) await sql()`delete from public.push_subscriptions where id = ${s.id}`;
      }
    }),
  );
}

interface Pending {
  id: string;
  user_id: string;
  type: string;
  payload: Record<string, unknown>;
  actor_name: string | null;
  email: string | null;
  dnd: boolean;
  dnd_until: Date | null;
  notify_likes: boolean;
  notify_messages: boolean;
  notify_alerts: boolean;
}

async function deliverOne(n: Pending, origin: string) {
  const tpl = TEMPLATES[n.type];
  const muted = n.dnd || (n.dnd_until !== null && n.dnd_until > new Date());
  if (!tpl || muted || (tpl.pref && !n[tpl.pref])) return;
  const msg = tpl.text(n.actor_name ?? "", n.payload);
  await sendPush(n.user_id, { ...msg, tag: n.id });
  if (tpl.email && n.email && isMailConfigured()) {
    await sendMail({ to: n.email, subject: msg.title, text: `${msg.body}\n\nÁbrelo en Convivo: ${origin}${msg.url}\n\nPuedes elegir qué avisos recibir en Ajustes → Notificaciones.` }).catch(() => undefined);
  }
}

/** Entrega las notificaciones pendientes recientes. Nunca lanza. */
export async function deliverPending(origin: string): Promise<number> {
  try {
    const rows = await sql().begin(async (tx) => {
      const pending = await tx<Pending[]>`
        select n.id, n.user_id, n.type::text as type, n.payload, a.name as actor_name, u.email::text as email,
               p.dnd, p.dnd_until, p.notify_likes, p.notify_messages, p.notify_alerts
          from public.notifications n
          join public.profiles p on p.id = n.user_id
          left join public.profiles a on a.id = n.actor_id
          left join app.users u on u.id = n.user_id
         where n.delivered_at is null and n.created_at > now() - interval '1 day'
         order by n.created_at
         limit ${BATCH}
         for update of n skip locked`;
      if (pending.length) await tx`update public.notifications set delivered_at = now() where id = any(${pending.map((p) => p.id)}::uuid[])`;
      return pending;
    });
    await Promise.all(rows.map((n) => deliverOne(n, origin)));
    return rows.length;
  } catch {
    return 0;
  }
}
