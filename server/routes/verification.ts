/**
 * Verificación del inmueble.
 *  · "photos": el anunciante hace fotos desde la app estando en el piso; el
 *    navegador envía su ubicación en ese momento y calculamos la distancia a
 *    la dirección del anuncio. Un administrador revisa y aprueba.
 *  · "video": solicita una videollamada de verificación con el equipo.
 * Las fotos de verificación son privadas (bucket documents).
 */
import { Hono } from "hono";
import { z } from "zod";
import { asUser, sql } from "../db.js";
import { body, fail, HTTP, requireUser, uuid, type AppEnv, type Ctx } from "../http.js";
import { audit } from "../security/audit.js";
import { enforce, LIMITS } from "../security/rateLimit.js";
import { IMAGE_MAX_DIM, prepareUpload, putFile, randomPath, signedUrl } from "../storage.js";

const MAX_PHOTO_BYTES = 8_388_608; // 8 MiB
const MAX_NOTE = 500;
const MAX_LAT = 90;
const MAX_LNG = 180;
const PHOTO_TTL_S = 600;
const LIST_LIMIT = 200;

async function requireAdmin(c: Ctx) {
  const user = requireUser(c);
  const [row] = await sql()<{ ok: boolean }[]>`select app.is_admin(${user.id}) as ok`;
  if (!row?.ok) fail(HTTP.forbidden, "forbidden", "Solo administradores.");
  return user;
}

export const verificationRoutes = new Hono<AppEnv>()

  .get("/listing-verification", async (c) => {
    const user = requireUser(c);
    const rows = await asUser(user.id, (tx) => tx`
      select id, method, status, distance_m, note, admin_note, created_at, reviewed_at
        from public.listing_verifications where provider_id = ${user.id} order by created_at desc limit 5`);
    return c.json({ requests: rows });
  })

  .post("/listing-verification", async (c) => {
    const user = requireUser(c);
    await enforce(`verify-listing:${user.id}`, LIMITS.report);
    const type = c.req.header("content-type") ?? "";
    if (!type.startsWith("multipart/form-data")) {
      const input = await body(c, z.object({ method: z.literal("video"), note: z.string().max(MAX_NOTE).default("") }));
      await asUser(user.id, (tx) => tx`
        insert into public.listing_verifications (provider_id, method, note) values (${user.id}, 'video', ${input.note || null})`);
      return c.json({ ok: true });
    }
    const form = await c.req.parseBody();
    const file = form.file;
    if (!(file instanceof File)) return fail(HTTP.badRequest, "no_file", "Falta la foto.");
    const lat = z.coerce.number().min(-MAX_LAT).max(MAX_LAT).parse(form.lat);
    const lng = z.coerce.number().min(-MAX_LNG).max(MAX_LNG).parse(form.lng);
    const prepared = await prepareUpload(new Uint8Array(await file.arrayBuffer()), ["image"], MAX_PHOTO_BYTES, IMAGE_MAX_DIM.document);
    const path = randomPath(user.id, "verify", prepared.ext);
    await putFile("documents", path, prepared.data, prepared.mime);
    const [row] = await asUser(user.id, (tx) => tx<{ distance_m: number | null }[]>`
      insert into public.listing_verifications (provider_id, method, path, lat, lng, distance_m)
      select ${user.id}, 'photos', ${path}, ${lat}, ${lng},
             case when v.lat is not null then public.distance_m(${lat}, ${lng}, v.lat, v.lng) end
        from public.provider_profiles v where v.profile_id = ${user.id}
      returning distance_m`);
    if (!row) return fail(HTTP.badRequest, "no_listing", "Primero publica tu anuncio.");
    return c.json({ ok: true, distance: row.distance_m });
  })

  // ---------------- Revisión (administración) ----------------
  .get("/admin/verifications", async (c) => {
    await requireAdmin(c);
    const rows = await sql()<{ id: string; path: string | null }[]>`
      select l.id, l.provider_id, l.method, l.status, l.path, l.distance_m, l.note, l.created_at,
             p.name, v.flat_location, u.email::text as email
        from public.listing_verifications l
        join public.profiles p on p.id = l.provider_id
        left join public.provider_profiles v on v.profile_id = l.provider_id
        left join app.users u on u.id = l.provider_id
       where l.status = 'pending' order by l.created_at limit ${LIST_LIMIT}`;
    const withUrls = await Promise.all(rows.map(async ({ path, ...r }) => ({ ...r, photo_url: path ? await signedUrl("documents", path, PHOTO_TTL_S) : null })));
    return c.json({ requests: withUrls });
  })

  .post("/admin/verifications/:id", async (c) => {
    const admin = await requireAdmin(c);
    const id = uuid.parse(c.req.param("id"));
    const input = await body(c, z.object({ approve: z.boolean(), note: z.string().max(MAX_NOTE).default("") }));
    const [row] = await sql()<{ provider_id: string }[]>`
      update public.listing_verifications
         set status = ${input.approve ? "approved" : "rejected"}, admin_note = ${input.note || null}, reviewed_by = ${admin.id}, reviewed_at = now()
       where id = ${id} and status = 'pending' returning provider_id`;
    if (!row) return fail(HTTP.notFound, "not_found", "Solicitud no encontrada.");
    if (input.approve) {
      await sql()`update public.provider_profiles set verified_at = now() where profile_id = ${row.provider_id}`;
      await sql()`insert into public.notifications (user_id, type, payload) values (${row.provider_id}, 'listing_verified', '{}'::jsonb)`;
    }
    await audit("admin_action", { userId: admin.id, ip: c.get("ip"), meta: { action: "listing_verification", id, approve: input.approve } });
    return c.json({ ok: true });
  });
