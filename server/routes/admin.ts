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
import { signedUrl } from "../storage.js";

const RESET_LINK_TTL_MS = 86_400_000; // 24 h
const DOC_TTL_S = 300;
const AUDIT_LIMIT = 200;
const MAX_EVENT = 40;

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
  });
