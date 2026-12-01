/**
 * /api/cron/* — tareas programadas con Vercel Cron (vercel.json → crons).
 * Vercel envía "Authorization: Bearer <CRON_SECRET>".
 */
import { Hono } from "hono";
import { env } from "../env.js";
import { fail, HTTP, type AppEnv, type Ctx } from "../http.js";
import { safeEqual } from "../security/crypto.js";
import { purgeExpiredSessions } from "../security/session.js";
import { sql } from "../db.js";
import { listObjects, removeFiles, type Bucket } from "../storage.js";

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
  .get("/cleanup", async (c) => {
    requireCron(c);
    await purgeExpiredSessions();
    return c.json({ ok: true });
  })

  /** Borra ficheros subidos que ya no aparecen en la base de datos. */
  .get("/orphans", async (c) => {
    requireCron(c);
    const refs = await referencedPaths();
    const cutoff = Date.now() - ORPHAN_GRACE_MS;
    const removed = await Promise.all(
      (Object.keys(refs) as Bucket[]).map(async (bucket) => {
        const orphans = (await listObjects(bucket)).filter((o) => !refs[bucket].has(o.path) && o.createdAt.getTime() < cutoff).map((o) => o.path);
        await removeFiles(bucket, orphans);
        return orphans.length;
      }),
    );
    return c.json({ removed: removed.reduce((a, b) => a + b, 0) });
  });
