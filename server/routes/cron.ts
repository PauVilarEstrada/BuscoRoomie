/**
 * /api/cron/* — tareas programadas con Vercel Cron (vercel.json → crons).
 * Vercel envía "Authorization: Bearer <CRON_SECRET>".
 */
import { Hono } from "hono";
import { env } from "../env.js";
import { fail, HTTP, type AppEnv, type Ctx } from "../http.js";
import { safeEqual } from "../security/crypto.js";
import { purgeExpiredSessions } from "../security/session.js";
import { isLang, MAIL, render } from "../messages.js";
import { sql } from "../db.js";
import { listObjects, removeFiles, type Bucket } from "../storage.js";
import { deliverPending } from "../notify.js";
import { isMailConfigured, sendMail } from "../mail.js";

const MONDAY = 1;
const REMINDER_WINDOW_H = 36;
const WEEKLY_BATCH = 500;
const CONFIRM_EVERY_DAYS = 14;
const CONFIRM_GRACE_DAYS = 3;

const originOf = (c: Ctx) => env().APP_ORIGIN ?? new URL(c.req.url).origin;

/** Crea recordatorios para las visitas aceptadas de las próximas horas. */
async function visitReminders(): Promise<number> {
  const rows = await sql()<{ id: string }[]>`
    with due as (
      update public.visits v set reminded_at = now()
       where v.status = 'accepted' and v.reminded_at is null
         and v.scheduled_at between now() and now() + make_interval(hours => ${REMINDER_WINDOW_H})
      returning v.id, v.match_id, v.scheduled_at
    ), people as (
      select d.id, d.match_id, d.scheduled_at, m.profile_a as user_id, m.profile_b as other from due d join public.matches m on m.id = d.match_id
      union all
      select d.id, d.match_id, d.scheduled_at, m.profile_b, m.profile_a from due d join public.matches m on m.id = d.match_id
    )
    insert into public.notifications (user_id, actor_id, type, payload)
    select user_id, other, 'visit_reminder',
           jsonb_build_object('match_id', match_id, 'visit_id', id,
             'when_at', scheduled_at)
      from people
    returning id`;
  return rows.length;
}

/**
 * Caducidad de anuncios: pide confirmación a los que llevan 14 días sin
 * confirmar ni editar, y oculta los que no respondieron en 3 días.
 */
async function listingChecks(): Promise<{ asked: number; expired: number }> {
  const asked = await sql()`
    with due as (
      update public.provider_profiles v set confirm_requested_at = now()
       where v.available and v.confirm_requested_at is null
         and v.confirmed_at < now() - make_interval(days => ${CONFIRM_EVERY_DAYS})
      returning v.profile_id
    )
    insert into public.notifications (user_id, type, payload)
    select profile_id, 'listing_check', '{}'::jsonb from due
    returning id`;
  const expired = await sql()`
    with gone as (
      update public.provider_profiles v set available = false, hidden_reason = 'expired'
       where v.available and v.confirm_requested_at is not null
         and v.confirm_requested_at < now() - make_interval(days => ${CONFIRM_GRACE_DAYS})
      returning v.profile_id
    )
    insert into public.notifications (user_id, type, payload)
    select profile_id, 'listing_expired', '{}'::jsonb from gone
    returning id`;
  return { asked: asked.length, expired: expired.length };
}

async function cleanOrphans(): Promise<number> {
  const refs = await referencedPaths();
  const cutoff = Date.now() - ORPHAN_GRACE_MS;
  const removed = await Promise.all(
    (Object.keys(refs) as Bucket[]).map(async (bucket) => {
      const orphans = (await listObjects(bucket)).filter((o) => !refs[bucket].has(o.path) && o.createdAt.getTime() < cutoff).map((o) => o.path);
      await removeFiles(bucket, orphans);
      return orphans.length;
    }),
  );
  return removed.reduce((a, b) => a + b, 0);
}

/** Resumen semanal por correo: perfiles nuevos en tu ciudad. */
async function weeklySummary(origin: string): Promise<number> {
  if (!isMailConfigured()) return 0;
  const rows = await sql()<{ user_id: string; email: string; name: string; city: string; n: number; lang: string }[]>`
    select p.id as user_id, u.email::text as email, u.lang, p.name, p.location as city,
           (select count(*)::int from public.profiles o
             where o.id <> p.id and not o.is_banned and not o.is_admin and o.role is not null
               and o.created_at > now() - interval '7 days'
               and lower(o.location) = lower(p.location)) as n
      from public.profiles p
      join app.users u on u.id = p.id
      left join app.mail_state ms on ms.user_id = p.id
     where p.weekly_email and not p.is_banned and p.role is not null
       and (ms.weekly_sent_at is null or ms.weekly_sent_at < now() - interval '6 days')
     limit ${WEEKLY_BATCH}`;
  const toSend = rows.filter((r) => r.n > 0);
  await Promise.all(
    toSend.map(async (r) => {
      const lang = isLang(r.lang) ? r.lang : "es";
      const vars = { n: r.n, city: r.city, name: r.name, url: `${origin}/app/match` };
      await sendMail({ to: r.email, subject: render(MAIL.weeklySubject, lang, vars), text: render(MAIL.weeklyBody, lang, vars) }).catch(() => undefined);
      await sql()`insert into app.mail_state (user_id, weekly_sent_at) values (${r.user_id}, now())
                  on conflict (user_id) do update set weekly_sent_at = now()`;
    }),
  );
  return toSend.length;
}

const ORPHAN_GRACE_MS = 86_400_000; // 24 h: deja margen a subidas en curso

/** Rutas referenciadas desde la base de datos, por bucket. */
async function referencedPaths(): Promise<Record<Bucket, Set<string>>> {
  const rows = await sql()<{ bucket: Bucket; path: string }[]>`
    select 'photos' as bucket, storage_path as path from public.photos
    union all select 'chat', image_path from public.messages where image_path is not null
    union all select 'chat', audio_path from public.messages where audio_path is not null
    union all select 'chat', image_path from public.group_messages where image_path is not null
    union all select 'documents', id_doc_path from public.profiles where id_doc_path is not null
    union all select 'documents', doc_path from public.applications where doc_path is not null
    union all select 'photos', path from public.listing_verifications where path is not null
  `;
  const buckets: Bucket[] = ["photos", "chat", "documents"];
  return Object.fromEntries(buckets.map((b) => [b, new Set(rows.filter((r) => r.bucket === b).map((r) => r.path))])) as Record<Bucket, Set<string>>;
}

function requireCron(c: Ctx) {
  const secret = env().CRON_SECRET;
  const header = c.req.header("authorization") ?? "";
  if (!secret || !safeEqual(header, `Bearer ${secret}`)) fail(HTTP.unauthorized, "unauthorized", "No autorizado.");
}

export const cronRoutes = new Hono<AppEnv>()
  /**
   * Tarea diaria única (el plan gratuito de Vercel permite crons diarios):
   * limpieza, recordatorios de visitas y entrega de avisos; los lunes, además,
   * resumen semanal por correo y limpieza de ficheros huérfanos.
   */
  .get("/daily", async (c) => {
    requireCron(c);
    await purgeExpiredSessions();
    const reminders = await visitReminders();
    const listings = await listingChecks();
    await sql()`delete from app.request_metrics where hour < now() - interval '30 days'`;
    // Plazos de conservación que promete la política de privacidad.
    await sql()`delete from app.audit_log where created_at < now() - interval '12 months'`;
    await sql()`delete from app.error_events where resolved_at is not null and resolved_at < now() - interval '6 months'`;
    await sql()`delete from app.user_devices where last_seen < now() - interval '12 months'`;
    const delivered = await deliverPending(originOf(c));
    const monday = new Date().getUTCDay() === MONDAY;
    const weekly = monday ? await weeklySummary(originOf(c)) : 0;
    const orphans = monday ? await cleanOrphans() : 0;
    return c.json({ reminders, listings, delivered, weekly, orphans });
  })

  .get("/cleanup", async (c) => {
    requireCron(c);
    await purgeExpiredSessions();
    return c.json({ ok: true });
  })

  /** Borra ficheros subidos que ya no aparecen en la base de datos. */
  .get("/orphans", async (c) => {
    requireCron(c);
    return c.json({ removed: await cleanOrphans() });
  });
