/**
 * Perfil propio, fotos, verificación de identidad, cuenta, candidatos y swipes.
 * Todas las consultas corren como app_user (RLS + triggers de la BD activos).
 */
import { LANGS } from "../messages.js";
import { Hono } from "hono";
import { z } from "zod";
import { asUser, sql, type Tx } from "../db.js";
import { body, fail, HTTP, query, requireUser, uuid, type AppEnv, type Ctx } from "../http.js";
import { audit } from "../security/audit.js";
import { verifyPassword } from "../security/crypto.js";
import { enforce, LIMITS } from "../security/rateLimit.js";
import { destroySession } from "../security/session.js";
import { metroOf, slugify } from "../../shared/cities.js";
import { IMAGE_MAX_DIM, perceptualHash, prepareUpload, putFile, randomPath, removeFiles } from "../storage.js";

const MAX_PHOTO_BYTES = 6_291_456; // 6 MiB (el cliente ya comprime)
const MAX_DOC_BYTES = 8_388_608; // 8 MiB
const MAX_TEXT = 2000;
const MAX_SHORT = 120;
const MAX_HASH = 64;
const DECK_LIMIT = 200;
const BROWSE_LIMIT = 400;

const ROLE_TABLE = {
  room_seeker: "seeker_profiles",
  room_provider: "provider_profiles",
  group_seeker: "group_profiles",
} as const;
type Role = keyof typeof ROLE_TABLE;
const VISIBLE_ROLES: Record<Role, Role[]> = {
  room_seeker: ["room_provider", "group_seeker"],
  room_provider: ["room_seeker"],
  group_seeker: ["group_seeker", "room_seeker"],
};

const SIMILAR_MAX_BITS = 6; // de 64: casi idénticas
const MIN_TEXTURE_BITS = 6; // imágenes lisas (todo 0 o todo 1) no se comparan

/** Marca para revisión las fotos casi idénticas de otras cuentas (posible anuncio copiado). */
async function flagSimilarPhotos(photoId: string, ownerId: string, phash: string): Promise<void> {
  const ones = phash.split("").filter((b) => b === "1").length;
  if (ones < MIN_TEXTURE_BITS || ones > phash.length - MIN_TEXTURE_BITS) return;
  await sql()`
    insert into app.photo_flags (photo_id, match_id, distance)
    select ${photoId}, ph.id, bit_count(ph.phash # ${phash}::bit(64))
      from public.photos ph
     where ph.phash is not null and ph.profile_id <> ${ownerId}
       and bit_count(ph.phash # ${phash}::bit(64)) <= ${SIMILAR_MAX_BITS}
     limit 20
    on conflict do nothing`;
}

/**
 * Lista de espera: quien vive fuera de las ciudades abiertas queda apuntado
 * para avisarle cuando lleguemos. Si se muda a una ciudad abierta, sale.
 */
async function syncWaitlist(userId: string, location: string): Promise<boolean> {
  if (metroOf(location)) {
    await sql()`delete from app.waitlist where user_id = ${userId}`;
    return false;
  }
  const city = location.split(",").map((x) => x.trim()).filter(Boolean).pop() ?? location.trim();
  await sql()`
    insert into app.waitlist (user_id, city, city_key) values (${userId}, ${city}, ${slugify(city)})
    on conflict (user_id) do update set city = excluded.city, city_key = excluded.city_key,
      notified_at = case when app.waitlist.city_key = excluded.city_key then app.waitlist.notified_at end`;
  return true;
}

/** Columnas del perfil que el propio usuario puede editar. */
const EDITABLE = new Set([
  "name", "last_name", "birth_date", "location", "gender", "occupation", "bio", "instagram", "phone",
  "dnd", "dnd_until", "weekly_email", "notify_likes", "notify_messages", "notify_alerts", "prompts",
  "quiz", "intro_video_url", "languages", "roomie_type", "spotify_artists",
]);
const PROTECTED_ROLE_COLUMNS = new Set(["profile_id", "created_at", "updated_at"]);

const base = z.object({
  name: z.string().trim().min(1).max(MAX_SHORT),
  last_name: z.string().trim().max(MAX_SHORT).nullable(),
  birth_date: z.string().date(),
  location: z.string().trim().min(1).max(MAX_SHORT),
  gender: z.string().max(MAX_SHORT),
  occupation: z.string().max(MAX_SHORT),
  bio: z.string().max(MAX_TEXT),
});

let roleColumns: Promise<Record<string, Set<string>>> | null = null;
async function readRoleColumns(): Promise<Record<string, Set<string>>> {
  const rows = await sql()<{ table_name: string; column_name: string }[]>`
    select table_name, column_name from information_schema.columns
     where table_schema = 'public' and table_name = any(${Object.values(ROLE_TABLE)})`;
  const tables = [...new Set(rows.map((r) => r.table_name))];
  return Object.fromEntries(
    tables.map((t) => [t, new Set(rows.filter((r) => r.table_name === t).map((r) => r.column_name))]),
  );
}

/** Valida que solo se envían columnas existentes y editables de la tabla de rol. */
async function cleanRoleData(role: Role, data: Record<string, unknown>) {
  roleColumns ??= readRoleColumns();
  const allowed = (await roleColumns)[ROLE_TABLE[role]] ?? new Set();
  const bad = Object.keys(data).filter((k) => !allowed.has(k) || PROTECTED_ROLE_COLUMNS.has(k));
  if (bad.length) fail(HTTP.badRequest, "bad_fields", `Campos no válidos: ${bad.join(", ")}`);
  return data;
}

async function myCard(tx: Tx, uid: string) {
  const [row] = await tx<{ card: unknown }[]>`select public.profile_card(${uid}) as card`;
  return row?.card ?? null;
}

async function multipartFile(c: Ctx, field = "file") {
  const form = await c.req.parseBody();
  const file = form[field];
  if (!(file instanceof File)) return fail(HTTP.badRequest, "no_file", "Falta el archivo.");
  return { form, data: new Uint8Array(await file.arrayBuffer()) };
}

export const profileRoutes = new Hono<AppEnv>()

  .get("/profile/me", async (c) => {
    const user = requireUser(c);
    return c.json({ profile: await asUser(user.id, (tx) => myCard(tx, user.id)) });
  })

  .get("/profiles/:id", async (c) => {
    const user = requireUser(c);
    const id = uuid.parse(c.req.param("id"));
    return c.json({ profile: await asUser(user.id, (tx) => myCard(tx, id)) });
  })

  /** Idioma preferido: se usa para correos y avisos push. */
  .put("/profile/lang", async (c) => {
    const user = requireUser(c);
    const input = await body(c, z.object({ lang: z.enum(LANGS) }));
    await sql()`update app.users set lang = ${input.lang} where id = ${user.id}`;
    return c.json({ ok: true });
  })

  .put("/profile/base", async (c) => {
    const user = requireUser(c);
    const input = await body(c, base);
    await asUser(user.id, (tx) => tx`
      insert into public.profiles ${tx({ id: user.id, ...input })}
      on conflict (id) do update set name = excluded.name, last_name = excluded.last_name,
        birth_date = excluded.birth_date, location = excluded.location, gender = excluded.gender::public.gender_t,
        occupation = excluded.occupation::public.occupation_t, bio = excluded.bio
    `);
    const waitlisted = await syncWaitlist(user.id, input.location);
    return c.json({ ok: true, waitlisted });
  })

  .put("/profile/role", async (c) => {
    const user = requireUser(c);
    const input = await body(c, z.object({ role: z.enum(["room_seeker", "room_provider", "group_seeker"]), data: z.record(z.string(), z.unknown()) }));
    const data = await cleanRoleData(input.role, input.data);
    const table = ROLE_TABLE[input.role];
    await asUser(user.id, async (tx) => {
      const row = { ...data, profile_id: user.id };
      const cols = Object.keys(data);
      await (cols.length
        ? tx`insert into ${tx(table)} ${tx(row)} on conflict (profile_id) do update set ${tx(data, ...cols)}`
        : tx`insert into ${tx(table)} ${tx(row)} on conflict (profile_id) do nothing`);
      await tx`update public.profiles set role = ${input.role}::public.user_role where id = ${user.id}`;
    });
    return c.json({ ok: true });
  })

  .patch("/profile/role", async (c) => {
    const user = requireUser(c);
    const input = await body(c, z.object({ data: z.record(z.string(), z.unknown()) }));
    await asUser(user.id, async (tx) => {
      const [p] = await tx<{ role: Role | null }[]>`select role from public.profiles where id = ${user.id}`;
      if (!p?.role) fail(HTTP.badRequest, "no_role", "Todavía no has elegido tu situación.");
      const role = p?.role as Role;
      const data = await cleanRoleData(role, input.data);
      const cols = Object.keys(data);
      if (cols.length) await tx`update ${tx(ROLE_TABLE[role])} set ${tx(data, ...cols)} where profile_id = ${user.id}`;
    });
    return c.json({ ok: true });
  })

  .patch("/profile", async (c) => {
    const user = requireUser(c);
    const input = await body(c, z.record(z.string(), z.unknown()));
    const bad = Object.keys(input).filter((k) => !EDITABLE.has(k));
    if (bad.length) fail(HTTP.badRequest, "bad_fields", `Campos no editables: ${bad.join(", ")}`);
    const cols = Object.keys(input);
    if (cols.length) await asUser(user.id, (tx) => tx`update public.profiles set ${tx(input, ...cols)} where id = ${user.id}`);
    return c.json({ ok: true });
  })

  .post("/profile/reset-role", async (c) => {
    const user = requireUser(c);
    const flatPaths = await asUser(user.id, async (tx) => {
      await tx`delete from public.seeker_profiles where profile_id = ${user.id}`;
      await tx`delete from public.provider_profiles where profile_id = ${user.id}`;
      await tx`delete from public.group_profiles where profile_id = ${user.id}`;
      const flats = await tx<{ storage_path: string }[]>`
        delete from public.photos where profile_id = ${user.id} and kind = 'flat' returning storage_path`;
      await tx`update public.profiles set role = null where id = ${user.id}`;
      return flats.map((f) => f.storage_path);
    });
    await removeFiles("photos", flatPaths);
    return c.json({ ok: true });
  })

  // ---------------- Fotos ----------------
  .post("/photos", async (c) => {
    const user = requireUser(c);
    await enforce(`upload:${user.id}`, LIMITS.upload);
    const { form, data } = await multipartFile(c);
    const kind = z.enum(["person", "flat"]).parse(form.kind);
    const ahash = z.string().max(MAX_HASH).optional().parse(form.ahash || undefined);
    const file = await prepareUpload(data, ["image"], MAX_PHOTO_BYTES, IMAGE_MAX_DIM.photo);
    const phash = await perceptualHash(file.data);
    const path = randomPath(user.id, kind, file.ext);
    await putFile("photos", path, file.data, file.mime);
    try {
      const photo = await asUser(user.id, async (tx) => {
        const [{ n }] = await tx<{ n: number }[]>`
          select count(*)::int as n from public.photos where profile_id = ${user.id} and kind = ${kind}`;
        const [row] = await tx<{ id: string }[]>`
          insert into public.photos (profile_id, kind, storage_path, position, ahash, phash)
          values (${user.id}, ${kind}, ${path}, ${n}, ${ahash ?? null}, ${phash}::bit(64))
          returning id, profile_id, kind, storage_path, position, is_avatar, created_at`;
        return row;
      });
      if (photo && phash) await flagSimilarPhotos(photo.id, user.id, phash);
      return c.json({ photo });
    } catch (err) {
      await removeFiles("photos", [path]);
      throw err;
    }
  })

  .delete("/photos/:id", async (c) => {
    const user = requireUser(c);
    const id = uuid.parse(c.req.param("id"));
    const [row] = await asUser(user.id, (tx) => tx<{ storage_path: string }[]>`
      delete from public.photos where id = ${id} and profile_id = ${user.id} returning storage_path`);
    if (!row) return fail(HTTP.notFound, "not_found", "Foto no encontrada.");
    await removeFiles("photos", [row.storage_path]);
    return c.json({ ok: true });
  })

  .post("/photos/:id/avatar", async (c) => {
    const user = requireUser(c);
    const id = uuid.parse(c.req.param("id"));
    await asUser(user.id, async (tx) => {
      await tx`update public.photos set is_avatar = false where profile_id = ${user.id} and kind = 'person'`;
      await tx`update public.photos set is_avatar = true where id = ${id} and profile_id = ${user.id}`;
    });
    return c.json({ ok: true });
  })

  .post("/id-verification", async (c) => {
    const user = requireUser(c);
    await enforce(`upload:${user.id}`, LIMITS.upload);
    const { data } = await multipartFile(c);
    const file = await prepareUpload(data, ["image", "pdf"], MAX_DOC_BYTES, IMAGE_MAX_DIM.document);
    const path = randomPath(user.id, "id", file.ext);
    await putFile("documents", path, file.data, file.mime);
    await asUser(user.id, (tx) => tx`select public.request_id_verification(${path})`);
    return c.json({ ok: true });
  })

  /** Perfil en pausa (modo vacaciones): deja de aparecer hasta reactivarlo o hasta la fecha indicada. */
  .post("/profile/pause", async (c) => {
    const user = requireUser(c);
    const input = await body(c, z.object({
      paused: z.boolean(),
      until: z.string().date().nullable().default(null),
    }));
    const [row] = await asUser(user.id, (tx) => tx<{ paused_at: string | null; paused_until: string | null }[]>`
      update public.profiles
         set paused_at = case when ${input.paused} then now() end, paused_until = ${input.paused ? input.until : null}::date
       where id = ${user.id}
      returning paused_at, paused_until`);
    return c.json(row ?? { paused_at: null, paused_until: null });
  })

  /** Destino habitual (trabajo o universidad) para estimar trayectos. Privado. */
  .put("/profile/commute", async (c) => {
    const user = requireUser(c);
    const input = await body(c, z.object({
      label: z.string().trim().min(1).max(MAX_SHORT).nullable(),
      lat: z.number().min(-90).max(90).nullable(),
      lng: z.number().min(-180).max(180).nullable(),
    }));
    const clear = input.label === null || input.lat === null || input.lng === null;
    await asUser(user.id, (tx) => tx`
      update public.profiles
         set commute_label = ${clear ? null : input.label}, commute_lat = ${clear ? null : input.lat}, commute_lng = ${clear ? null : input.lng}
       where id = ${user.id}`);
    return c.json({ ok: true });
  })

  // ---------------- Cuenta (RGPD) ----------------
  /** Portabilidad (art. 20 RGPD): todos los datos propios en JSON. Sin hashes, claves ni datos de terceros. */
  .get("/account/export", async (c) => {
    const user = requireUser(c);
    await enforce(`export:${user.id}`, LIMITS.passwordReset);
    const own = (table: string, column: string) =>
      sql()`select coalesce(jsonb_agg(to_jsonb(t) order by t.created_at), '[]'::jsonb) as rows
              from ${sql()(`public.${table}`)} t where ${sql()(column)} = ${user.id}`;
    const ownNoDate = (table: string, column: string) =>
      sql()`select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) as rows from ${sql()(`public.${table}`)} t where ${sql()(column)} = ${user.id}`;
    const [[account], [profile]] = await Promise.all([
      sql()`select email::text, created_at, email_confirmed_at, mfa_enabled_at from app.users where id = ${user.id}`,
      sql()`select to_jsonb(p) - 'id_doc_path' as row from public.profiles p where p.id = ${user.id}`,
    ]);
    const sections: Record<string, [string, string, boolean]> = {
      seeker_profile: ["seeker_profiles", "profile_id", false],
      provider_profile: ["provider_profiles", "profile_id", false],
      group_profile: ["group_profiles", "profile_id", false],
      rooms: ["rooms", "provider_id", true],
      photos: ["photos", "profile_id", true],
      messages_sent: ["messages", "sender_id", true],
      group_messages_sent: ["group_messages", "sender_id", true],
      swipes: ["swipes", "swiper_id", true],
      favorites: ["favorites", "user_id", true],
      reviews_written: ["reviews", "reviewer_id", true],
      applications: ["applications", "applicant_id", true],
      saved_searches: ["saved_searches", "user_id", true],
      reports_sent: ["reports", "reporter_id", true],
      blocks: ["blocks", "blocker_id", true],
      notifications: ["notifications", "user_id", true],
      support_tickets: ["support_tickets", "user_id", true],
    };
    const entries = await Promise.all(
      Object.entries(sections).map(async ([key, [table, column, dated]]) => {
        const [r] = await (dated ? own(table, column) : ownNoDate(table, column)).catch(() => ownNoDate(table, column));
        return [key, r?.rows ?? []] as const;
      }),
    );
    c.header("Content-Disposition", `attachment; filename="convivo-mis-datos-${new Date().toISOString().slice(0, 10)}.json"`);
    c.header("Cache-Control", "no-store");
    return c.json({ exported_at: new Date().toISOString(), account, profile: profile?.row ?? null, ...Object.fromEntries(entries) });
  })

  .delete("/account", async (c) => {
    const user = requireUser(c);
    const input = await body(c, z.object({ password: z.string().min(1).max(MAX_SHORT) }));
    const [row] = await sql()<{ password_hash: string }[]>`select password_hash from app.users where id = ${user.id}`;
    if (!row || !(await verifyPassword(input.password, row.password_hash))) {
      return fail(HTTP.badRequest, "invalid_password", "La contraseña no es correcta.");
    }
    const files = await sql()<{ bucket: "photos" | "chat" | "documents"; path: string }[]>`
      select 'photos' as bucket, storage_path as path from public.photos where profile_id = ${user.id}
      union all select 'chat', image_path from public.messages where sender_id = ${user.id} and image_path is not null
      union all select 'chat', audio_path from public.messages where sender_id = ${user.id} and audio_path is not null
      union all select 'chat', image_path from public.group_messages where sender_id = ${user.id} and image_path is not null
      union all select 'documents', id_doc_path from public.profiles where id = ${user.id} and id_doc_path is not null
    `;
    await asUser(user.id, (tx) => tx`select public.delete_my_account()`);
    await sql()`delete from app.users where id = ${user.id}`;
    await Promise.all(
      (["photos", "chat", "documents"] as const).map((b) => removeFiles(b, files.filter((f) => f.bucket === b).map((f) => f.path))),
    );
    await audit("account_deleted", { ip: c.get("ip"), meta: { user: user.id } });
    await destroySession(c, user.sessionId);
    return c.json({ ok: true });
  })

  // ---------------- Descubrir ----------------
  .get("/candidates", async (c) => {
    const user = requireUser(c);
    const { mode } = query(c, z.object({ mode: z.enum(["deck", "browse"]).default("deck") }));
    const cards = await asUser(user.id, async (tx) => {
      const [me] = await tx<{ role: Role | null }[]>`select role from public.profiles where id = ${user.id}`;
      if (!me?.role) return [];
      const rows = await tx<{ card: unknown }[]>`
        select public.profile_card(p.id) as card
          from public.profiles p
         where p.id <> ${user.id}
           and not p.is_admin and not p.is_banned
           and p.role = any(${VISIBLE_ROLES[me.role]}::public.user_role[])
           and not exists (select 1 from public.swipes s where s.swiper_id = ${user.id} and s.swiped_id = p.id)
           and p.id not in (select public.get_hidden_profile_ids())
           and not public.is_paused(p)
           and not exists (select 1 from public.provider_profiles v where v.profile_id = p.id and not v.available)
         order by p.last_active_at desc
         limit ${mode === "browse" ? BROWSE_LIMIT : DECK_LIMIT}
      `;
      return rows.map((r) => r.card);
    });
    return c.json({ candidates: cards });
  })

  .post("/swipes", async (c) => {
    const user = requireUser(c);
    const input = await body(c, z.object({
      target: uuid, liked: z.boolean(), origin: z.enum(["match", "feed"]).default("match"), super: z.boolean().default(false),
    }));
    const match = await asUser(user.id, async (tx) => {
      await tx`
        insert into public.swipes (swiper_id, swiped_id, liked, origin, is_super)
        values (${user.id}, ${input.target}, ${input.liked}, ${input.origin}, ${input.super})
        on conflict (swiper_id, swiped_id) do update set liked = excluded.liked, origin = excluded.origin, is_super = excluded.is_super`;
      if (!input.liked) return null;
      const [a, b] = [user.id, input.target].sort();
      const [m] = await tx`select id, profile_a, profile_b, source, created_at, started_by from public.matches where profile_a = ${a} and profile_b = ${b}`;
      return m ?? null;
    });
    return c.json({ match });
  })

  .delete("/swipes/:target", async (c) => {
    const user = requireUser(c);
    const target = uuid.parse(c.req.param("target"));
    await asUser(user.id, (tx) => tx`delete from public.swipes where swiper_id = ${user.id} and swiped_id = ${target}`);
    return c.json({ ok: true });
  });
