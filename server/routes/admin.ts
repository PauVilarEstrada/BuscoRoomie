/**
 * /api/admin — acciones exclusivas de administración que no son funciones SQL:
 * identidades baneadas, documentos de identidad, enlaces de recuperación,
 * auditoría de seguridad y desbloqueo de cuentas.
 */
import { Hono } from "hono";
import { z } from "zod";
import { sql } from "../db.js";
import { env } from "../env.js";
import { fail, HTTP, query, requireUser, uuid, type AppEnv, type Ctx } from "../http.js";
import { audit } from "../security/audit.js";
import { randomToken, sha256 } from "../security/crypto.js";
import { publicBase, signedUrl } from "../storage.js";
import { BUCKETS_MS, flushMetrics } from "../metrics.js";

const RESET_LINK_TTL_MS = 86_400_000; // 24 h
const DOC_TTL_S = 300;
const AUDIT_LIMIT = 200;
const MAX_EVENT = 40;
const ANOMALY_RATIO = 0.6;
const MIN_ZONE_SAMPLES = 5;
const AMBASSADOR_BOOSTS = 5;
const P95 = 0.95;
const P50 = 0.5;
const MAX_HOURS = 720;

async function requireAdmin(c: Ctx) {
  const user = requireUser(c);
  const [row] = await sql()<{ ok: boolean }[]>`select app.is_admin(${user.id}) as ok`;
  if (!row?.ok) fail(HTTP.forbidden, "forbidden", "Solo administradores.");
  return user;
}

export const adminRoutes = new Hono<AppEnv>()

  .get("/banned", async (c) => {
    await requireAdmin(c);
    const rows = await sql()`select * from public.banned_identities order by banned_at desc`;
    return c.json({ banned: rows });
  })

  .get("/id-doc/:user", async (c) => {
    const admin = await requireAdmin(c);
    const target = uuid.parse(c.req.param("user"));
    const [row] = await sql()<{ id_doc_path: string | null }[]>`select id_doc_path from public.profiles where id = ${target}`;
    if (!row?.id_doc_path) return fail(HTTP.notFound, "not_found", "Sin documento.");
    await audit("admin_action", { userId: admin.id, ip: c.get("ip"), meta: { action: "view_id_doc", target } });
    return c.json({ url: await signedUrl("documents", row.id_doc_path, DOC_TTL_S) });
  })

  /** Genera un enlace de restablecimiento para un usuario (útil sin servidor de correo). */
  .post("/users/:user/reset-link", async (c) => {
    const admin = await requireAdmin(c);
    const target = uuid.parse(c.req.param("user"));
    const token = randomToken();
    const [row] = await sql()<{ id: string }[]>`
      insert into app.auth_tokens (user_id, purpose, token_hash, expires_at)
      select id, 'reset_password', ${sha256(token)}, ${new Date(Date.now() + RESET_LINK_TTL_MS)} from app.users where id = ${target}
      returning user_id as id`;
    if (!row) return fail(HTTP.notFound, "not_found", "Usuario no encontrado.");
    await audit("admin_action", { userId: admin.id, ip: c.get("ip"), meta: { action: "reset_link", target } });
    const origin = env().APP_ORIGIN ?? new URL(c.req.url).origin;
    return c.json({ url: `${origin}/auth/reset?token=${token}` });
  })

  .post("/users/:user/unlock", async (c) => {
    const admin = await requireAdmin(c);
    const target = uuid.parse(c.req.param("user"));
    await sql()`update app.users set failed_logins = 0, locked_until = null where id = ${target}`;
    await audit("admin_action", { userId: admin.id, ip: c.get("ip"), meta: { action: "unlock", target } });
    return c.json({ ok: true });
  })

  .post("/users/:user/logout-all", async (c) => {
    const admin = await requireAdmin(c);
    const target = uuid.parse(c.req.param("user"));
    await sql()`delete from app.sessions where user_id = ${target}`;
    await audit("admin_action", { userId: admin.id, ip: c.get("ip"), meta: { action: "logout_all", target } });
    return c.json({ ok: true });
  })

  .get("/errors", async (c) => {
    await requireAdmin(c);
    const { status } = query(c, z.object({ status: z.enum(["open", "resolved", "all"]).default("open") }));
    const rows = await sql()`
      select id, source, message, stack, url, user_agent, occurrences, first_seen, last_seen, resolved_at
        from app.error_events
       where (${status} = 'all' or (${status} = 'open' and resolved_at is null) or (${status} = 'resolved' and resolved_at is not null))
       order by last_seen desc limit ${AUDIT_LIMIT}`;
    return c.json({ errors: rows });
  })

  .post("/errors/:id/resolve", async (c) => {
    const admin = await requireAdmin(c);
    const id = z.coerce.number().int().parse(c.req.param("id"));
    await sql()`update app.error_events set resolved_at = now() where id = ${id}`;
    await audit("admin_action", { userId: admin.id, ip: c.get("ip"), meta: { action: "resolve_error", id } });
    return c.json({ ok: true });
  })

  /** Dispositivos usados por varias cuentas (posibles duplicados o multicuentas tras un baneo). */
  .get("/duplicates", async (c) => {
    await requireAdmin(c);
    const rows = await sql()`
      select d.device_hash,
             max(d.label) as label,
             jsonb_agg(jsonb_build_object('id', u.id, 'email', u.email::text, 'name', p.name,
                       'banned', coalesce(p.is_banned, false), 'last_seen', d.last_seen) order by d.last_seen desc) as accounts
        from app.user_devices d
        join app.users u on u.id = d.user_id
        left join public.profiles p on p.id = u.id
       group by d.device_hash
      having count(*) > 1
       order by max(d.last_seen) desc
       limit ${AUDIT_LIMIT}`;
    return c.json({ devices: rows.map(({ device_hash: _hash, ...r }) => r) });
  })

  .get("/audit", async (c) => {
    await requireAdmin(c);
    const { event } = query(c, z.object({ event: z.string().max(MAX_EVENT).optional() }));
    const rows = await sql()`
      select a.id, a.event, a.ip, a.user_agent, a.meta, a.created_at, u.email::text as email
        from app.audit_log a left join app.users u on u.id = a.user_id
       where (${event ?? null}::text is null or a.event = ${event ?? null})
       order by a.created_at desc limit ${AUDIT_LIMIT}`;
    return c.json({ events: rows });
  })

  /** Fotos casi idénticas en cuentas distintas (posible anuncio copiado). */
  .get("/photo-flags", async (c) => {
    await requireAdmin(c);
    const base = publicBase();
    const rows = await sql()`
      select f.photo_id, f.match_id, f.distance, f.created_at,
             a.storage_path as photo_path, a.profile_id as photo_owner, pa.name as photo_owner_name, pa.created_at as photo_owner_since,
             b.storage_path as match_path, b.profile_id as match_owner, pb.name as match_owner_name, pb.created_at as match_owner_since
        from app.photo_flags f
        join public.photos a on a.id = f.photo_id join public.profiles pa on pa.id = a.profile_id
        join public.photos b on b.id = f.match_id join public.profiles pb on pb.id = b.profile_id
       where f.reviewed_at is null
       order by f.created_at desc limit ${AUDIT_LIMIT}`;
    return c.json({ base, flags: rows });
  })

  .post("/photo-flags/review", async (c) => {
    const admin = await requireAdmin(c);
    const input = z.object({ photo_id: uuid, match_id: uuid }).parse(await c.req.json());
    await sql()`update app.photo_flags set reviewed_at = now() where photo_id = ${input.photo_id} and match_id = ${input.match_id}`;
    await audit("admin_action", { userId: admin.id, ip: c.get("ip"), meta: { action: "review_photo_flag", ...input } });
    return c.json({ ok: true });
  })

  /** Anuncios con precio muy por debajo de la media de su ciudad (posible estafa). */
  .get("/price-anomalies", async (c) => {
    await requireAdmin(c);
    const rows = await sql()`
      with listings as (
        select v.profile_id, v.price, v.flat_location, lower(trim(split_part(v.flat_location, ',', -1))) as city
          from public.provider_profiles v join public.profiles p on p.id = v.profile_id
         where v.available and not p.is_banned
      ), stats as (
        select city, round(avg(price))::int as avg_price, count(*)::int as samples from listings group by city
      )
      select l.profile_id, p.name, l.flat_location, l.price, s.avg_price, s.samples, p.created_at
        from listings l join stats s using (city) join public.profiles p on p.id = l.profile_id
       where s.samples >= ${MIN_ZONE_SAMPLES} and l.price < s.avg_price * ${ANOMALY_RATIO}
       order by l.price::float / s.avg_price
       limit ${AUDIT_LIMIT}`;
    return c.json({ listings: rows });
  })

  /** Lista de espera agrupada por ciudad. */
  .get("/waitlist", async (c) => {
    await requireAdmin(c);
    const rows = await sql()`
      select city_key, mode() within group (order by city) as city,
             count(*) filter (where notified_at is null)::int as waiting,
             count(*) filter (where notified_at is not null)::int as notified,
             max(created_at) as last_signup
        from app.waitlist group by city_key order by waiting desc, last_signup desc limit ${AUDIT_LIMIT}`;
    return c.json({ cities: rows });
  })

  /** Avisa (push + email) a la lista de espera de una ciudad que ya puede usar Convivo. */
  .post("/waitlist/notify", async (c) => {
    const admin = await requireAdmin(c);
    const { city_key } = z.object({ city_key: z.string().min(1).max(MAX_EVENT) }).parse(await c.req.json());
    const rows = await sql()`
      with due as (
        update app.waitlist set notified_at = now() where city_key = ${city_key} and notified_at is null
        returning user_id, city
      )
      insert into public.notifications (user_id, type, payload)
      select d.user_id, 'waitlist_open', jsonb_build_object('city', d.city)
        from due d join public.profiles p on p.id = d.user_id
      returning id`;
    await audit("admin_action", { userId: admin.id, ip: c.get("ip"), meta: { action: "waitlist_notify", city_key, sent: rows.length } });
    return c.json({ sent: rows.length });
  })

  /** Solicitudes del programa de embajadores con sus invitaciones. */
  .get("/ambassadors", async (c) => {
    await requireAdmin(c);
    const rows = await sql()`
      select a.user_id, a.university, a.motivation, a.instagram, a.status, a.created_at, a.reviewed_at,
             p.name, p.referrals_count, u.email::text as email
        from public.ambassadors a join public.profiles p on p.id = a.user_id join app.users u on u.id = a.user_id
       order by (a.status = 'pending') desc, a.created_at desc limit ${AUDIT_LIMIT}`;
    return c.json({ ambassadors: rows });
  })

  .post("/ambassadors/:id", async (c) => {
    const admin = await requireAdmin(c);
    const id = uuid.parse(c.req.param("id"));
    const { approve } = z.object({ approve: z.boolean() }).parse(await c.req.json());
    const status = approve ? "approved" : "rejected";
    const [row] = await sql()`update public.ambassadors set status = ${status}, reviewed_at = now() where user_id = ${id} returning user_id`;
    if (!row) return fail(HTTP.notFound, "not_found", "Solicitud no encontrada.");
    if (approve) await sql()`update public.profiles set bonus_boosts = bonus_boosts + ${AMBASSADOR_BOOSTS} where id = ${id}`;
    await sql()`insert into public.notifications (user_id, type, payload) values (${id}, 'ambassador_update', ${sql().json({ status })})`;
    await audit("admin_action", { userId: admin.id, ip: c.get("ip"), meta: { action: "ambassador", id, status } });
    return c.json({ ok: true });
  })

  /** Latencia por endpoint en las últimas horas (percentiles aproximados por histograma). */
  .get("/latency", async (c) => {
    await requireAdmin(c);
    await flushMetrics(true);
    const { hours } = query(c, z.object({ hours: z.coerce.number().int().min(1).max(MAX_HOURS).default(24) }));
    const raw = await sql()<{ route: string; count: number; errors: number; total_ms: string; max_ms: number; buckets: number[] }[]>`
      select route, count, errors, total_ms, max_ms, buckets from app.request_metrics
       where hour > now() - make_interval(hours => ${hours})`;
    const byRoute = raw.reduce((m, r) => {
      const cur = m.get(r.route) ?? { route: r.route, count: 0, errors: 0, total_ms: 0, max_ms: 0, buckets: Array<number>(BUCKETS_MS.length + 1).fill(0) };
      cur.count += r.count;
      cur.errors += r.errors;
      cur.total_ms += Number(r.total_ms);
      cur.max_ms = Math.max(cur.max_ms, r.max_ms);
      cur.buckets = cur.buckets.map((n, i) => n + (r.buckets[i] ?? 0));
      return m.set(r.route, cur);
    }, new Map<string, { route: string; count: number; errors: number; total_ms: number; max_ms: number; buckets: number[] }>());
    const rows = [...byRoute.values()];
    const percentile = (buckets: number[], total: number, p: number) => {
      const target = total * p;
      const idx = buckets.reduce<{ acc: number; at: number }>((st, n, i) => (st.at >= 0 ? st : { acc: st.acc + n, at: st.acc + n >= target ? i : -1 }), { acc: 0, at: -1 }).at;
      return idx >= 0 && idx < BUCKETS_MS.length ? BUCKETS_MS[idx] : null;
    };
    const routes = rows.map((r) => ({
      route: r.route,
      count: r.count,
      errors: r.errors,
      avg_ms: r.count ? Math.round(r.total_ms / r.count) : 0,
      p50_lt_ms: percentile(r.buckets, r.count, P50),
      p95_lt_ms: percentile(r.buckets, r.count, P95),
      max_ms: r.max_ms,
    })).sort((a, b) => b.count * b.avg_ms - a.count * a.avg_ms);
    return c.json({ hours, routes });
  });
