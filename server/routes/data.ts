/**
 * Resto de recursos: notificaciones, favoritos, búsquedas guardadas,
 * habitaciones, solicitudes, reseñas, denuncias, soporte, mapa y eventos.
 */
import { Hono } from "hono";
import { z } from "zod";
import { asUser, sql } from "../db.js";
import { body, fail, HTTP, requireUser, uuid, type AppEnv } from "../http.js";
import { enforce, LIMITS } from "../security/rateLimit.js";
import { IMAGE_MAX_DIM, prepareUpload, putFile, randomPath, signedUrl } from "../storage.js";

const NO_USER = "00000000-0000-0000-0000-000000000000";
const NOTIFICATIONS_LIMIT = 50;
const MAP_LIMIT = 1000;
const MAX_NAME = 120;
const MAX_TEXT = 4000;
const MAX_SHORT_TEXT = 500;
const MAX_REVIEW = 150;
const MAX_QUESTION = 300;
const MAX_SUBJECT = 200;
const MAX_CONTEXT = 2000;
const MAX_EVENT = 60;
const MAX_LANG = 5;
const MAX_URL = 1000;
const MAX_EMAIL = 254;
const MAX_KEY = 200;
const MAX_PRICE = 100_000;
const MAX_POSITION = 100;
const RATING_MIN = 1;
const RATING_MAX = 5;
const MAX_DOC_BYTES = 8_388_608; // 8 MiB
const DOC_TTL_S = 600;
const GEOCODE_AGENT = "Convivo/1.0 (geocodificacion del servidor)";

const room = z.object({
  name: z.string().trim().min(1).max(MAX_NAME),
  price: z.number().int().min(0).max(MAX_PRICE),
  description: z.string().max(MAX_TEXT).default(""),
  position: z.number().int().min(0).max(MAX_POSITION).default(0),
  status: z.string().max(MAX_NAME).optional(),
});

export const dataRoutes = new Hono<AppEnv>()

  // ---------------- Notificaciones ----------------
  .get("/notifications", async (c) => {
    const user = requireUser(c);
    const rows = await asUser(user.id, (tx) => tx`
      select n.*, case when n.actor_id is not null then public.profile_mini(n.actor_id) end as actor
        from public.notifications n where n.user_id = ${user.id}
       order by n.created_at desc limit ${NOTIFICATIONS_LIMIT}`);
    return c.json({ notifications: rows });
  })

  .post("/notifications/read", async (c) => {
    const user = requireUser(c);
    await asUser(user.id, (tx) => tx`update public.notifications set read = true where user_id = ${user.id} and not read`);
    return c.json({ ok: true });
  })

  // ---------------- Favoritos ----------------
  .get("/favorites/ids", async (c) => {
    const user = requireUser(c);
    const rows = await asUser(user.id, (tx) => tx<{ target_id: string }[]>`select target_id from public.favorites where user_id = ${user.id}`);
    return c.json({ ids: rows.map((r) => r.target_id) });
  })

  .get("/favorites", async (c) => {
    const user = requireUser(c);
    const rows = await asUser(user.id, (tx) => tx<{ card: unknown }[]>`
      select public.profile_card(f.target_id) as card from public.favorites f
       where f.user_id = ${user.id} order by f.created_at desc`);
    return c.json({ profiles: rows.map((r) => r.card).filter(Boolean) });
  })

  .put("/favorites/:target", async (c) => {
    const user = requireUser(c);
    const target = uuid.parse(c.req.param("target"));
    await asUser(user.id, (tx) => tx`insert into public.favorites (user_id, target_id) values (${user.id}, ${target}) on conflict do nothing`);
    return c.json({ ok: true });
  })

  .delete("/favorites/:target", async (c) => {
    const user = requireUser(c);
    const target = uuid.parse(c.req.param("target"));
    await asUser(user.id, (tx) => tx`delete from public.favorites where user_id = ${user.id} and target_id = ${target}`);
    return c.json({ ok: true });
  })

  // ---------------- Búsquedas guardadas ----------------
  .get("/saved-searches", async (c) => {
    const user = requireUser(c);
    const rows = await asUser(user.id, (tx) => tx`select * from public.saved_searches where user_id = ${user.id} order by created_at desc`);
    return c.json({ searches: rows });
  })

  .post("/saved-searches", async (c) => {
    const user = requireUser(c);
    const input = await body(c, z.object({ name: z.string().trim().min(1).max(MAX_NAME), mode: z.string().max(MAX_NAME), filters: z.record(z.string(), z.unknown()), alerts: z.boolean() }));
    const [row] = await asUser(user.id, (tx) => tx`
      insert into public.saved_searches (user_id, name, mode, filters, alerts)
      values (${user.id}, ${input.name}, ${input.mode}, ${tx.json(input.filters as never)}, ${input.alerts}) returning *`);
    return c.json({ search: row });
  })

  .patch("/saved-searches/:id", async (c) => {
    const user = requireUser(c);
    const id = uuid.parse(c.req.param("id"));
    const { alerts } = await body(c, z.object({ alerts: z.boolean() }));
    await asUser(user.id, (tx) => tx`update public.saved_searches set alerts = ${alerts} where id = ${id} and user_id = ${user.id}`);
    return c.json({ ok: true });
  })

  .delete("/saved-searches/:id", async (c) => {
    const user = requireUser(c);
    const id = uuid.parse(c.req.param("id"));
    await asUser(user.id, (tx) => tx`delete from public.saved_searches where id = ${id} and user_id = ${user.id}`);
    return c.json({ ok: true });
  })

  // ---------------- Habitaciones de un piso ----------------
  .get("/rooms", async (c) => {
    const user = requireUser(c);
    const provider = uuid.parse(c.req.query("provider") ?? user.id);
    const rows = await asUser(user.id, (tx) => tx`select * from public.rooms where provider_id = ${provider} order by position`);
    return c.json({ rooms: rows });
  })

  .post("/rooms", async (c) => {
    const user = requireUser(c);
    const input = await body(c, room);
    await asUser(user.id, (tx) => tx`
      insert into public.rooms (provider_id, name, price, description, position)
      values (${user.id}, ${input.name}, ${input.price}, ${input.description.trim()}, ${input.position})`);
    return c.json({ ok: true });
  })

  .patch("/rooms/:id", async (c) => {
    const user = requireUser(c);
    const id = uuid.parse(c.req.param("id"));
    const patch = await body(c, room.partial());
    const cols = Object.keys(patch);
    if (cols.length) {
      await asUser(user.id, (tx) => tx`update public.rooms set ${tx(patch, ...(cols as (keyof typeof patch)[]))} where id = ${id} and provider_id = ${user.id}`);
    }
    return c.json({ ok: true });
  })

  .delete("/rooms/:id", async (c) => {
    const user = requireUser(c);
    const id = uuid.parse(c.req.param("id"));
    await asUser(user.id, (tx) => tx`delete from public.rooms where id = ${id} and provider_id = ${user.id}`);
    return c.json({ ok: true });
  })

  // ---------------- Solicitudes a un piso ----------------
  .post("/applications", async (c) => {
    const user = requireUser(c);
    const form = await c.req.parseBody();
    const providerId = uuid.parse(form.provider_id);
    const message = z.string().max(MAX_SHORT_TEXT).default("").parse(form.message ?? "");
    const moveIn = z.string().date().nullish().parse(form.move_in || null);
    const file = form.file;
    const docPath = await (async () => {
      if (!(file instanceof File)) return null;
      await enforce(`upload:${user.id}`, LIMITS.upload);
      const data = new Uint8Array(await file.arrayBuffer());
      const prepared = await prepareUpload(data, ["image", "pdf"], MAX_DOC_BYTES, IMAGE_MAX_DIM.document);
      const path = randomPath(user.id, "application", prepared.ext);
      await putFile("documents", path, prepared.data, prepared.mime);
      return path;
    })();
    await asUser(user.id, (tx) => tx`
      insert into public.applications (applicant_id, provider_id, message, move_in, doc_path)
      values (${user.id}, ${providerId}, ${message || null}, ${moveIn ?? null}, ${docPath})
      on conflict (applicant_id, provider_id) do update
        set message = excluded.message, move_in = excluded.move_in,
            doc_path = coalesce(excluded.doc_path, applications.doc_path)`);
    return c.json({ ok: true });
  })

  .get("/applications/received", async (c) => {
    const user = requireUser(c);
    const rows = await asUser(user.id, (tx) => tx`
      select a.id, a.applicant_id, a.provider_id, a.message, a.move_in, a.status, a.response_note, a.responded_at, a.created_at,
             a.doc_path is not null as has_doc, public.profile_card(a.applicant_id) as applicant
        from public.applications a where a.provider_id = ${user.id} order by a.created_at desc`);
    return c.json({ applications: rows });
  })

  .get("/applications/sent", async (c) => {
    const user = requireUser(c);
    const rows = await asUser(user.id, (tx) => tx`
      select a.id, a.provider_id, a.message, a.move_in, a.status, a.response_note, a.responded_at, a.created_at,
             a.doc_path is not null as has_doc, public.profile_card(a.provider_id) as provider
        from public.applications a where a.applicant_id = ${user.id} order by a.created_at desc`);
    return c.json({ applications: rows });
  })

  .delete("/applications/:id", async (c) => {
    const user = requireUser(c);
    const id = uuid.parse(c.req.param("id"));
    await asUser(user.id, (tx) => tx`delete from public.applications where id = ${id} and applicant_id = ${user.id} and status = 'pending'`);
    return c.json({ ok: true });
  })

  .get("/applications/:id/doc", async (c) => {
    const user = requireUser(c);
    const id = uuid.parse(c.req.param("id"));
    const [row] = await asUser(user.id, (tx) => tx<{ doc_path: string | null }[]>`
      select doc_path from public.applications where id = ${id} and ${user.id} in (provider_id, applicant_id)`);
    if (!row?.doc_path) return fail(HTTP.notFound, "not_found", "Documento no encontrado.");
    return c.redirect(await signedUrl("documents", row.doc_path, DOC_TTL_S));
  })

  // ---------------- Reseñas, denuncias y soporte ----------------
  .post("/reviews", async (c) => {
    const user = requireUser(c);
    const input = await body(c, z.object({ reviewed_id: uuid, rating: z.number().int().min(RATING_MIN).max(RATING_MAX), comment: z.string().max(MAX_REVIEW).default("") }));
    await asUser(user.id, (tx) => tx`
      insert into public.reviews (reviewer_id, reviewed_id, rating, comment)
      values (${user.id}, ${input.reviewed_id}, ${input.rating}, ${input.comment.trim() || null})
      on conflict (reviewer_id, reviewed_id) do update set rating = excluded.rating, comment = excluded.comment`);
    return c.json({ ok: true });
  })

  .post("/reports", async (c) => {
    const user = requireUser(c);
    await enforce(`report:${user.id}`, LIMITS.report);
    const input = await body(c, z.object({ reported_id: uuid, reason: z.string().min(1).max(MAX_EVENT), details: z.string().max(MAX_TEXT).default("") }));
    await asUser(user.id, (tx) => tx`
      insert into public.reports (reporter_id, reported_id, reason, details)
      values (${user.id}, ${input.reported_id}, ${input.reason}, ${input.details.trim() || null})`);
    return c.json({ ok: true });
  })

  .post("/support/faq-miss", async (c) => {
    const input = await body(c, z.object({ question: z.string().min(1).max(MAX_QUESTION), lang: z.string().max(MAX_LANG).default("es") }));
    await enforce(`faq:${c.get("ip")}`, LIMITS.report);
    await asUser(c.get("user")?.id ?? NO_USER, (tx) => tx`
      insert into public.faq_misses (question, lang) values (${input.question}, ${input.lang})`);
    return c.json({ ok: true });
  })

  .post("/support/tickets", async (c) => {
    const user = c.get("user");
    await enforce(`ticket:${c.get("ip")}`, LIMITS.report);
    const input = await body(c, z.object({
      email: z.string().email().max(MAX_EMAIL), subject: z.string().min(1).max(MAX_SUBJECT),
      message: z.string().min(1).max(MAX_TEXT), lang: z.string().max(MAX_LANG).default("es"),
      bot_context: z.string().max(MAX_CONTEXT).nullish(),
    }));
    await asUser(user?.id ?? NO_USER, (tx) => tx`
      insert into public.support_tickets (user_id, email, subject, message, lang, bot_context)
      values (${user?.id ?? null}, ${input.email}, ${input.subject}, ${input.message}, ${input.lang}, ${input.bot_context ?? null})`);
    return c.json({ ok: true });
  })

  // ---------------- Mapa ----------------
  .get("/map/listings", async (c) => {
    const user = requireUser(c);
    const rows = await asUser(user.id, (tx) => tx<{ listing: unknown }[]>`
      select to_jsonb(v) || jsonb_build_object('profiles', jsonb_build_object(
               'id', p.id, 'name', p.name,
               'photos', coalesce((select jsonb_agg(to_jsonb(ph) - 'ahash' - 'phash' order by ph.kind, ph.position)
                                     from public.photos ph where ph.profile_id = p.id), '[]'::jsonb))) as listing
        from public.provider_profiles v join public.profiles p on p.id = v.profile_id
       where v.available and v.lat is not null and v.lng is not null and not p.is_banned and not public.is_paused(p)
         and v.profile_id not in (select public.get_hidden_profile_ids())
       limit ${MAP_LIMIT}`);
    return c.json({ listings: rows.map((r) => r.listing) });
  })

  // ---------------- Geocodificación (proxy con caché) ----------------
  .get("/geocode", async (c) => {
    const user = requireUser(c);
    const q = z.string().trim().min(2).max(MAX_NAME).parse(c.req.query("q")).toLowerCase();
    const [cached] = await sql()<{ lat: number | null; lng: number | null }[]>`select lat, lng from app.geocode_cache where query = ${q}`;
    if (cached) return c.json({ result: cached.lat === null ? null : { lat: cached.lat, lng: cached.lng } });
    await enforce(`geocode:${user.id}`, LIMITS.write);
    const url = `https://nominatim.openstreetmap.org/search?format=json&countrycodes=es&limit=1&q=${encodeURIComponent(q)}`;
    const res = await fetch(url, { headers: { Accept: "application/json", "User-Agent": GEOCODE_AGENT } }).catch(() => null);
    const data = res?.ok ? ((await res.json()) as { lat: string; lon: string }[]) : null;
    if (!data) return c.json({ result: null });
    const hit = data[0] ? { lat: Number(data[0].lat), lng: Number(data[0].lon) } : null;
    await sql()`insert into app.geocode_cache (query, lat, lng) values (${q}, ${hit?.lat ?? null}, ${hit?.lng ?? null}) on conflict do nothing`;
    return c.json({ result: hit });
  })

  // ---------------- Métricas internas ----------------
  .post("/events", async (c) => {
    const user = requireUser(c);
    const input = await body(c, z.object({ type: z.string().min(1).max(MAX_EVENT), target: z.string().max(MAX_NAME).nullish() }));
    await asUser(user.id, (tx) => tx`insert into public.app_events (user_id, type, target) values (${user.id}, ${input.type}, ${input.target ?? null})`);
    return c.json({ ok: true });
  })

  .post("/events/login", async (c) => {
    const user = requireUser(c);
    const input = await body(c, z.object({ city: z.string().max(MAX_NAME).nullish(), lat: z.number().nullish(), lng: z.number().nullish() }));
    await asUser(user.id, (tx) => tx`
      insert into public.login_events (user_id, city, country, lat, lng)
      values (${user.id}, ${input.city ?? null}, 'ES', ${input.lat ?? null}, ${input.lng ?? null})`);
    return c.json({ ok: true });
  })

  .put("/push-subscription", async (c) => {
    const user = requireUser(c);
    const input = await body(c, z.object({ endpoint: z.string().url().max(MAX_URL), p256dh: z.string().max(MAX_KEY), auth: z.string().max(MAX_KEY) }));
    await asUser(user.id, (tx) => tx`
      insert into public.push_subscriptions (user_id, endpoint, p256dh, auth)
      values (${user.id}, ${input.endpoint}, ${input.p256dh}, ${input.auth})
      on conflict (endpoint) do update set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth`);
    return c.json({ ok: true });
  });
