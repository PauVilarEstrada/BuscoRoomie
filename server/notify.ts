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
import { isLang, MAIL, render, type Lang } from "./messages.js";

const BATCH = 50;
const NOT_FOUND = 404;
const GONE_STATUS = 410;
// La suscripción ya no existe (el usuario desinstaló o revocó el permiso): se borra.
const GONE = [NOT_FOUND, GONE_STATUS];
const PUSH_TTL_S = 86_400;

type Pref = "notify_likes" | "notify_messages" | "notify_alerts" | null;

type Msg = Record<Lang, string>;
const m = (es: string, ca: string, en: string, fr: string, it: string): Msg => ({ es, ca, en, fr, it });

interface Template {
  pref: Pref;
  email: boolean;
  url: (payload: Record<string, unknown>) => string;
  title: Msg;
  body: Msg;
  /** Si hay nombre del otro usuario, se usa como título en lugar de `title`. */
  actorAsTitle?: boolean;
}

const chat = (p: Record<string, unknown>) => (p.match_id ? `/app/messages/${String(p.match_id)}` : "/app/messages");
const to = (path: string) => () => path;

/** Fecha y hora de una visita en el idioma y la zona horaria de España, p. ej. «el 12/03 a las 18:00». */
function whenLabel(iso: unknown, lang: Lang): string {
  const d = new Date(String(iso ?? ""));
  if (Number.isNaN(d.getTime())) return { es: "pronto", ca: "aviat", en: "soon", fr: "bientôt", it: "presto" }[lang];
  return d.toLocaleString(lang, { timeZone: "Europe/Madrid", weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });
}

/* eslint-disable ts-patterns/no-magic-numbers -- plantillas de texto */
export const TEMPLATES: Record<string, Template> = {
  like_received: { pref: "notify_likes", email: false, url: to("/app/likes"),
    title: m("Le gustas a alguien", "Li agrades a algú", "Someone likes you", "Tu plais à quelqu'un", "Piaci a qualcuno"),
    body: m("Alguien te ha dado like en RoomMatch. Descubre quién.", "Algú t'ha fet like a RoomMatch. Descobreix qui.", "Someone liked you on RoomMatch. Find out who.", "Quelqu'un t'a liké sur RoomMatch. Découvre qui.", "Qualcuno ti ha messo like su RoomMatch. Scopri chi.") },
  new_match: { pref: "notify_messages", email: false, url: chat,
    title: m("¡Nuevo match! 🎉", "Nou match! 🎉", "New match! 🎉", "Nouveau match ! 🎉", "Nuovo match! 🎉"),
    body: m("{{actor}}Ya podéis hablar.", "{{actor}}Ja podeu parlar.", "{{actor}}You can chat now.", "{{actor}}Vous pouvez discuter.", "{{actor}}Ora potete parlare.") },
  new_message: { pref: "notify_messages", email: false, url: chat, actorAsTitle: true,
    title: m("Nuevo mensaje", "Nou missatge", "New message", "Nouveau message", "Nuovo messaggio"),
    body: m("Te ha escrito un mensaje.", "T'ha escrit un missatge.", "Sent you a message.", "T'a écrit un message.", "Ti ha scritto un messaggio.") },
  direct_request: { pref: "notify_messages", email: false, url: chat, actorAsTitle: true,
    title: m("Nuevo chat", "Nou xat", "New chat", "Nouvelle discussion", "Nuova chat"),
    body: m("Ha abierto un chat contigo.", "Ha obert un xat amb tu.", "Started a chat with you.", "A ouvert une discussion avec toi.", "Ha aperto una chat con te.") },
  search_alert: { pref: "notify_alerts", email: true, url: to("/app/feed"),
    title: m("Nueva habitación para ti", "Nova habitació per a tu", "A new room for you", "Une nouvelle chambre pour toi", "Una nuova stanza per te"),
    body: m("Hay un anuncio nuevo que encaja con tu búsqueda guardada.", "Hi ha un anunci nou que encaixa amb la teva cerca desada.", "There's a new listing that matches your saved search.", "Une nouvelle annonce correspond à ta recherche enregistrée.", "C'è un nuovo annuncio che corrisponde alla tua ricerca salvata.") },
  review_received: { pref: null, email: false, url: to("/app/settings"),
    title: m("Nueva reseña", "Nova ressenya", "New review", "Nouvel avis", "Nuova recensione"),
    body: m("Alguien ha dejado una reseña en tu perfil.", "Algú ha deixat una ressenya al teu perfil.", "Someone left a review on your profile.", "Quelqu'un a laissé un avis sur ton profil.", "Qualcuno ha lasciato una recensione sul tuo profilo.") },
  application_update: { pref: "notify_alerts", email: true, url: to("/app/applications"),
    title: m("Tu solicitud tiene novedades", "La teva sol·licitud té novetats", "Your application has news", "Ta demande a du nouveau", "La tua richiesta ha novità"),
    body: m("Han respondido a tu solicitud de habitación.", "Han respost a la teva sol·licitud d'habitació.", "Your room application has been answered.", "On a répondu à ta demande de chambre.", "Hanno risposto alla tua richiesta di stanza.") },
  visit_reminder: { pref: null, email: true, url: chat,
    title: m("Recordatorio de visita", "Recordatori de visita", "Visit reminder", "Rappel de visite", "Promemoria della visita"),
    body: m("Tienes una visita {{with}}: {{when}}.", "Tens una visita {{with}}: {{when}}.", "You have a visit {{with}}: {{when}}.", "Tu as une visite {{with}} : {{when}}.", "Hai una visita {{with}}: {{when}}.") },
  visit_update: { pref: "notify_messages", email: false, url: chat,
    title: m("Visita", "Visita", "Visit", "Visite", "Visita"),
    body: m("{{actor}}Ha cambiado el estado de la visita.", "{{actor}}Ha canviat l'estat de la visita.", "{{actor}}Updated the visit.", "{{actor}}A mis à jour la visite.", "{{actor}}Ha aggiornato la visita.") },
  listing_verified: { pref: null, email: true, url: to("/app/stats"),
    title: m("Piso verificado ✅", "Pis verificat ✅", "Flat verified ✅", "Logement vérifié ✅", "Casa verificata ✅"),
    body: m("Tu anuncio ya muestra la insignia de piso verificado.", "El teu anunci ja mostra la insígnia de pis verificat.", "Your listing now shows the verified flat badge.", "Ton annonce affiche désormais le badge de logement vérifié.", "Il tuo annuncio mostra ora il badge di casa verificata.") },
  squad_invite: { pref: null, email: false, url: to("/app/settings"),
    title: m("Invitación", "Invitació", "Invitation", "Invitation", "Invito"),
    body: m("{{actor}}Quiere buscar piso contigo.", "{{actor}}Vol buscar pis amb tu.", "{{actor}}Wants to look for a flat with you.", "{{actor}}Veut chercher un logement avec toi.", "{{actor}}Vuole cercare casa con te.") },
  listing_check: { pref: null, email: true, url: to("/app/settings?tab=perfil#anuncio"),
    title: m("¿Tu habitación sigue disponible?", "La teva habitació continua disponible?", "Is your room still available?", "Ta chambre est-elle toujours disponible ?", "La tua stanza è ancora disponibile?"),
    body: m("Confírmalo con un toque para que tu anuncio siga visible. Si no respondes en 3 días, lo ocultaremos.", "Confirma-ho amb un toc perquè el teu anunci continuï visible. Si no respons en 3 dies, l'amagarem.", "Confirm with one tap so your listing stays visible. If you don't reply within 3 days, we'll hide it.", "Confirme-le d'un geste pour que ton annonce reste visible. Sans réponse sous 3 jours, nous la masquerons.", "Confermalo con un tocco perché il tuo annuncio resti visibile. Se non rispondi entro 3 giorni, lo nasconderemo.") },
  listing_expired: { pref: null, email: true, url: to("/app/settings?tab=perfil#anuncio"),
    title: m("Hemos ocultado tu anuncio", "Hem amagat el teu anunci", "We've hidden your listing", "Nous avons masqué ton annonce", "Abbiamo nascosto il tuo annuncio"),
    body: m("No confirmaste que la habitación sigue disponible. Puedes volver a publicarlo cuando quieras.", "No vas confirmar que l'habitació continuava disponible. El pots tornar a publicar quan vulguis.", "You didn't confirm the room was still available. You can publish it again whenever you like.", "Tu n'as pas confirmé que la chambre était toujours disponible. Tu peux la republier quand tu veux.", "Non hai confermato che la stanza fosse ancora disponibile. Puoi ripubblicarlo quando vuoi.") },
  waitlist_open: { pref: null, email: true, url: to("/app/match"),
    title: m("¡Convivo ya está en {{city}}!", "Convivo ja és a {{city}}!", "Convivo is now in {{city}}!", "Convivo est maintenant à {{city}} !", "Convivo è arrivato a {{city}}!"),
    body: m("Ya puedes encontrar habitación y compañeros de piso en tu ciudad.", "Ja pots trobar habitació i companys de pis a la teva ciutat.", "You can now find a room and flatmates in your city.", "Tu peux maintenant trouver une chambre et des colocataires dans ta ville.", "Ora puoi trovare una stanza e coinquilini nella tua città.") },
  ambassador_update: { pref: null, email: true, url: to("/embajadores"),
    title: m("Programa de embajadores", "Programa d'ambaixadors", "Ambassador programme", "Programme ambassadeurs", "Programma ambassador"),
    body: m("{{ambassador}}", "{{ambassador}}", "{{ambassador}}", "{{ambassador}}", "{{ambassador}}") },
  plan_activated: { pref: null, email: false, url: to("/app"),
    title: m("Convivo", "Convivo", "Convivo", "Convivo", "Convivo"),
    body: m("Hay novedades en tu cuenta.", "Hi ha novetats al teu compte.", "There's news on your account.", "Il y a du nouveau sur ton compte.", "Ci sono novità sul tuo account.") },
};
const AMBASSADOR: Record<"approved" | "other", Msg> = {
  approved: m("¡Bienvenido al programa de embajadores! Ya puedes compartir tu enlace.", "Et donem la benvinguda al programa d'ambaixadors! Ja pots compartir el teu enllaç.", "Welcome to the ambassador programme! You can now share your link.", "Bienvenue dans le programme ambassadeurs ! Tu peux maintenant partager ton lien.", "Benvenuto nel programma ambassador! Ora puoi condividere il tuo link."),
  other: m("Hemos revisado tu solicitud de embajador.", "Hem revisat la teva sol·licitud d'ambaixador.", "We've reviewed your ambassador application.", "Nous avons examiné ta demande d'ambassadeur.", "Abbiamo esaminato la tua richiesta di ambassador."),
};
const WITH: Msg = m("con {{actor}}", "amb {{actor}}", "with {{actor}}", "avec {{actor}}", "con {{actor}}");

/** Texto de una notificación en el idioma del usuario. */
export function buildMessage(tpl: Template, type: string, lang: Lang, actor: string, payload: Record<string, unknown>) {
  const actorLead = actor ? `${actor}. ` : "";
  const vars: Record<string, string> = {
    actor: actorLead,
    city: String(payload.city ?? { es: "tu ciudad", ca: "la teva ciutat", en: "your city", fr: "ta ville", it: "la tua città" }[lang]),
    when: whenLabel(payload.when_at, lang),
    with: actor ? render(WITH, lang, { actor }) : "",
    ambassador: render(AMBASSADOR[payload.status === "approved" ? "approved" : "other"], lang),
  };
  const title = tpl.actorAsTitle && actor ? actor : render(tpl.title, lang, vars);
  const body = render(tpl.body, lang, vars).replace(/\s+/g, " ").trim(); // eslint-disable-line ts-patterns/require-regex-example -- colapsa espacios sobrantes
  return { title: type === "new_match" && actor ? render(tpl.title, lang) : title, body, url: tpl.url(payload) };
}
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
  lang: Lang;
}

async function deliverOne(n: Pending, origin: string) {
  const tpl = TEMPLATES[n.type];
  const muted = n.dnd || (n.dnd_until !== null && n.dnd_until > new Date());
  if (!tpl || muted || (tpl.pref && !n[tpl.pref])) return;
  const lang = isLang(n.lang) ? n.lang : "es";
  const msg = buildMessage(tpl, n.type, lang, n.actor_name ?? "", n.payload);
  await sendPush(n.user_id, { ...msg, tag: n.id });
  if (tpl.email && n.email && isMailConfigured()) {
    const text = `${msg.body}\n\n${render(MAIL.notifyOpen, lang, { url: origin + msg.url })}\n\n${render(MAIL.notifyPrefs, lang)}`;
    await sendMail({ to: n.email, subject: msg.title, text }).catch(() => undefined);
  }
}

/** Entrega las notificaciones pendientes recientes. Nunca lanza. */
export async function deliverPending(origin: string): Promise<number> {
  try {
    const rows = await sql().begin(async (tx) => {
      const pending = await tx<Pending[]>`
        select n.id, n.user_id, n.type::text as type, n.payload, a.name as actor_name, u.email::text as email,
               p.dnd, p.dnd_until, p.notify_likes, p.notify_messages, p.notify_alerts, u.lang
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
