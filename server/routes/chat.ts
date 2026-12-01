/**
 * Chat 1 a 1 y de grupo: conversaciones, mensajes paginados, respuestas,
 * reacciones, edición/borrado, adjuntos privados y estado de lectura.
 *
 * Los adjuntos viven en el bucket privado "chat"; el cliente recibe una URL de
 * /api/media/... que comprueba que eres participante y redirige a una URL
 * firmada de corta duración.
 */
import { Hono } from "hono";
import { z } from "zod";
import { asUser, sql, type Tx } from "../db.js";
import { detectRisk } from "../safety.js";
import { body, fail, HTTP, query, requireUser, uuid, type AppEnv, type Ctx } from "../http.js";
import { enforce, LIMITS } from "../security/rateLimit.js";
import { IMAGE_MAX_DIM, prepareUpload, putFile, randomPath, signedUrl } from "../storage.js";

const MAX_MESSAGE = 2000;
const MAX_CAPTION = 1000;
const MAX_IMAGE_BYTES = 6_291_456; // 6 MiB
const MAX_AUDIO_BYTES = 5_242_880; // 5 MiB
const MAX_AUDIO_SECS = 300;
const PAGE_DEFAULT = 40;
const PAGE_MAX = 100;
const EDIT_WINDOW_MIN = 15;
const MAX_EMOJI = 16;
const MAX_DETAILS = 1000;
const MEDIA_TTL_S = 600;
const MEDIA_CACHE_S = 540;
const MAX_REASON = 40;
const MAX_QUICK_REPLY = 500;

const page = z.object({
  before: z.string().datetime({ offset: true }).optional(),
  limit: z.coerce.number().int().min(1).max(PAGE_MAX).default(PAGE_DEFAULT),
});

/** Mensaje enriquecido: reacciones agregadas, vista previa de la respuesta y URLs de medios. */
const MESSAGE_JSON = (table: "messages" | "group_messages", reactions: string, mediaPrefix: string) => `
  jsonb_build_object(
    'id', m.id, 'sender_id', m.sender_id, 'created_at', m.created_at, 'edited_at', m.edited_at,
    'deleted_at', m.deleted_at, 'reply_to', m.reply_to,
    'content', case when m.deleted_at is null then m.content else '' end,
    'image_url', case when m.image_path is not null and m.deleted_at is null then '${mediaPrefix}' || m.id || '?k=image' end,
    ${table === "messages" ? `'audio_url', case when m.audio_path is not null and m.deleted_at is null then '${mediaPrefix}' || m.id || '?k=audio' end,
    'audio_secs', m.audio_secs, 'read', m.read, 'read_at', m.read_at, 'risk', m.risk,
    'card', case when m.card_profile_id is not null and m.deleted_at is null then public.profile_mini(m.card_profile_id) end,` : ""}
    'reply', (select jsonb_build_object('id', r.id, 'sender_id', r.sender_id,
                'content', case when r.deleted_at is null then left(r.content, 140) else '' end,
                'has_image', r.image_path is not null)
                from public.${table} r where r.id = m.reply_to),
    'reactions', coalesce((select jsonb_agg(jsonb_build_object('emoji', x.emoji, 'user_id', x.user_id))
                             from public.${reactions} x where x.message_id = m.id), '[]'::jsonb)
  )`;

const DM_JSON = MESSAGE_JSON("messages", "message_reactions", "/api/media/m/");
const GROUP_JSON = MESSAGE_JSON("group_messages", "group_message_reactions", "/api/media/g/");

async function assertParticipant(tx: Tx, matchId: string, uid: string) {
  const [m] = await tx<{ id: string }[]>`
    select id from public.matches where id = ${matchId} and ${uid} in (profile_a, profile_b)`;
  if (!m) fail(HTTP.notFound, "not_found", "Conversación no encontrada.");
}

async function assertMember(tx: Tx, groupId: string) {
  const [g] = await tx<{ ok: boolean }[]>`select public.is_group_member(${groupId}) as ok`;
  if (!g?.ok) fail(HTTP.notFound, "not_found", "Grupo no encontrado.");
}

interface Outgoing {
  content: string;
  replyTo: string | null;
  cardProfileId?: string | null;
  image?: { path: string };
  audio?: { path: string; secs: number };
}

/** Lee un mensaje entrante (JSON de texto o multipart con imagen/audio) y sube el adjunto. */
async function readOutgoing(c: Ctx, uid: string, allowAudio: boolean): Promise<Outgoing> {
  const type = c.req.header("content-type") ?? "";
  if (!type.startsWith("multipart/form-data")) {
    const input = await body(c, z.object({
      content: z.string().trim().max(MAX_MESSAGE).default(""),
      reply_to: uuid.nullish(),
      card_profile_id: uuid.nullish(),
    }).refine((v) => v.content.length > 0 || v.card_profile_id, { message: "Mensaje vacío" }));
    return { content: input.content, replyTo: input.reply_to ?? null, cardProfileId: input.card_profile_id ?? null };
  }
  await enforce(`upload:${uid}`, LIMITS.upload);
  const form = await c.req.parseBody();
  const file = form.file;
  if (!(file instanceof File)) return fail(HTTP.badRequest, "no_file", "Falta el archivo.");
  const data = new Uint8Array(await file.arrayBuffer());
  const kind = z.enum(["image", "audio"]).parse(form.kind);
  if (kind === "audio" && !allowAudio) fail(HTTP.badRequest, "no_audio", "Las notas de voz no están disponibles aquí.");
  const prepared = await prepareUpload(data, [kind], kind === "image" ? MAX_IMAGE_BYTES : MAX_AUDIO_BYTES, IMAGE_MAX_DIM.chat);
  const path = randomPath(uid, kind, prepared.ext);
  await putFile("chat", path, prepared.data, prepared.mime);
  const caption = z.string().max(MAX_CAPTION).default("").parse(form.caption ?? "");
  const replyTo = uuid.nullish().parse(form.reply_to || null) ?? null;
  if (kind === "image") return { content: caption, replyTo, image: { path } };
  const secs = z.coerce.number().int().min(1).max(MAX_AUDIO_SECS).parse(form.secs ?? 1);
  return { content: "", replyTo, audio: { path, secs } };
}

export const chatRoutes = new Hono<AppEnv>()

  // ---------------- Conversaciones 1 a 1 ----------------
  .get("/conversations", async (c) => {
    const user = requireUser(c);
    const rows = await asUser(user.id, (tx) => tx`
      with hidden as (select public.get_hidden_profile_ids() as id)
      select m.id, m.source, m.created_at, m.started_by, m.signal_key,
             public.profile_mini(case when m.profile_a = ${user.id} then m.profile_b else m.profile_a end) as other,
             (select jsonb_build_object('id', l.id, 'sender_id', l.sender_id, 'created_at', l.created_at,
                      'content', case when l.deleted_at is null then l.content else '' end,
                      'kind', case when l.deleted_at is not null then 'deleted' when l.image_path is not null then 'image'
                                   when l.audio_path is not null then 'audio' when l.card_profile_id is not null then 'card' else 'text' end, 'read', l.read)
                from public.messages l where l.match_id = m.id order by l.created_at desc limit 1) as last_message,
             (select count(*)::int from public.messages u where u.match_id = m.id and u.sender_id <> ${user.id} and not u.read) as unread
        from public.matches m
       where ${user.id} in (m.profile_a, m.profile_b)
         and m.profile_a not in (select id from hidden) and m.profile_b not in (select id from hidden)
       order by coalesce((select max(created_at) from public.messages x where x.match_id = m.id), m.created_at) desc
    `);
    return c.json({ conversations: rows });
  })

  .get("/conversations/:id", async (c) => {
    const user = requireUser(c);
    const id = uuid.parse(c.req.param("id"));
    const [row] = await asUser(user.id, (tx) => tx`
      select m.id, m.source, m.created_at, m.started_by, m.signal_key, m.profile_a, m.profile_b,
             public.profile_mini(case when m.profile_a = ${user.id} then m.profile_b else m.profile_a end) as other
        from public.matches m where m.id = ${id} and ${user.id} in (m.profile_a, m.profile_b)`);
    if (!row) return fail(HTTP.notFound, "not_found", "Conversación no encontrada.");
    return c.json({ conversation: row });
  })

  .get("/conversations/:id/messages", async (c) => {
    const user = requireUser(c);
    const id = uuid.parse(c.req.param("id"));
    const { before, limit } = query(c, page);
    const rows = await asUser(user.id, async (tx) => {
      await assertParticipant(tx, id, user.id);
      return tx<{ msg: unknown }[]>`
        select ${tx.unsafe(DM_JSON)} as msg from public.messages m
         where m.match_id = ${id} and (${before ?? null}::timestamptz is null or m.created_at < ${before ?? null}::timestamptz)
         order by m.created_at desc limit ${limit + 1}`;
    });
    return c.json({ messages: rows.slice(0, limit).map((r) => r.msg).reverse(), hasMore: rows.length > limit });
  })

  .post("/conversations/:id/messages", async (c) => {
    const user = requireUser(c);
    const id = uuid.parse(c.req.param("id"));
    await enforce(`msg:${user.id}`, LIMITS.message);
    const out = await readOutgoing(c, user.id, true);
    const risk = detectRisk(out.content);
    const [row] = await asUser(user.id, async (tx) => {
      await assertParticipant(tx, id, user.id);
      return tx<{ msg: unknown }[]>`
        with ins as (
          insert into public.messages (match_id, sender_id, content, reply_to, image_path, audio_path, audio_secs, card_profile_id, risk)
          values (${id}, ${user.id}, ${out.content}, ${out.replyTo}, ${out.image?.path ?? null},
                  ${out.audio?.path ?? null}, ${out.audio?.secs ?? null}, ${out.cardProfileId ?? null}, ${risk})
          returning *)
        select jsonb_build_object('id', m.id, 'sender_id', m.sender_id, 'created_at', m.created_at,
               'content', m.content, 'reply_to', m.reply_to, 'read', false, 'reactions', '[]'::jsonb, 'risk', m.risk,
               'card', case when m.card_profile_id is not null then public.profile_mini(m.card_profile_id) end,
               'image_url', case when m.image_path is not null then '/api/media/m/' || m.id || '?k=image' end,
               'audio_url', case when m.audio_path is not null then '/api/media/m/' || m.id || '?k=audio' end,
               'audio_secs', m.audio_secs) as msg
          from ins m`;
    });
    if (risk) {
      await asUser(user.id, (tx) => tx`insert into public.app_events (user_id, type, target) values (${user.id}, 'scam_flag', ${risk})`);
    }
    return c.json({ message: row?.msg });
  })

  /** Aviso de llamada al otro participante (la señalización WebRTC va por el tema de la conversación). */
  .post("/conversations/:id/call", async (c) => {
    const user = requireUser(c);
    const id = uuid.parse(c.req.param("id"));
    const { action } = await body(c, z.object({ action: z.enum(["ring", "cancel"]) }));
    await enforce(`call:${user.id}`, LIMITS.message);
    const [conv] = await asUser(user.id, (tx) => tx<{ other: string; name: string }[]>`
      select case when m.profile_a = ${user.id} then m.profile_b else m.profile_a end as other,
             (select name from public.profiles where id = ${user.id}) as name
        from public.matches m where m.id = ${id} and ${user.id} in (m.profile_a, m.profile_b)`);
    if (!conv) return fail(HTTP.notFound, "not_found", "Conversación no encontrada.");
    await sql()`select app.signal(${conv.other}, 'call', ${sql().json({ conv: id, action, from: conv.name })})`;
    return c.json({ ok: true });
  })

  /** Todas mis visitas (calendario). */
  .get("/visits", async (c) => {
    const user = requireUser(c);
    const rows = await asUser(user.id, (tx) => tx`
      select v.id, v.match_id, v.proposer_id, v.scheduled_at, v.note, v.status, v.created_at,
             public.profile_mini(case when m.profile_a = ${user.id} then m.profile_b else m.profile_a end) as other,
             (select pv.flat_location from public.provider_profiles pv where pv.profile_id in (m.profile_a, m.profile_b) limit 1) as address
        from public.visits v join public.matches m on m.id = v.match_id
       where ${user.id} in (m.profile_a, m.profile_b)
       order by v.scheduled_at`);
    return c.json({ visits: rows });
  })

  .post("/conversations/:id/read", async (c) => {
    const user = requireUser(c);
    const id = uuid.parse(c.req.param("id"));
    await asUser(user.id, (tx) => tx`select public.mark_conversation_read(${id})`);
    return c.json({ ok: true });
  })

  .patch("/messages/:id", async (c) => {
    const user = requireUser(c);
    const id = uuid.parse(c.req.param("id"));
    const input = await body(c, z.object({ content: z.string().trim().min(1).max(MAX_MESSAGE) }));
    const [row] = await asUser(user.id, (tx) => tx`
      update public.messages set content = ${input.content}, edited_at = now()
       where id = ${id} and sender_id = ${user.id} and deleted_at is null
         and image_path is null and audio_path is null
         and created_at > now() - make_interval(mins => ${EDIT_WINDOW_MIN})
      returning id`);
    if (!row) return fail(HTTP.badRequest, "not_editable", `Solo puedes editar tus mensajes de texto durante ${EDIT_WINDOW_MIN} minutos.`);
    return c.json({ ok: true });
  })

  .delete("/messages/:id", async (c) => {
    const user = requireUser(c);
    const id = uuid.parse(c.req.param("id"));
    const [row] = await asUser(user.id, (tx) => tx`
      update public.messages set content = '', deleted_at = now()
       where id = ${id} and sender_id = ${user.id} and deleted_at is null returning id`);
    if (!row) return fail(HTTP.notFound, "not_found", "Mensaje no encontrado.");
    return c.json({ ok: true });
  })

  .post("/messages/:id/reactions", async (c) => {
    const user = requireUser(c);
    const id = uuid.parse(c.req.param("id"));
    const { emoji } = await body(c, z.object({ emoji: z.string().min(1).max(MAX_EMOJI) }));
    const active = await asUser(user.id, async (tx) => {
      const removed = await tx`delete from public.message_reactions where message_id = ${id} and user_id = ${user.id} and emoji = ${emoji} returning 1`;
      if (removed.length) return false;
      await tx`insert into public.message_reactions (message_id, user_id, emoji) values (${id}, ${user.id}, ${emoji})`;
      return true;
    });
    return c.json({ active });
  })

  .get("/conversations/:id/visits", async (c) => {
    const user = requireUser(c);
    const id = uuid.parse(c.req.param("id"));
    const rows = await asUser(user.id, (tx) => tx`select * from public.visits where match_id = ${id} order by scheduled_at`);
    return c.json({ visits: rows });
  })

  .post("/blocks", async (c) => {
    const user = requireUser(c);
    await enforce(`report:${user.id}`, LIMITS.report);
    const input = await body(c, z.object({ blocked_id: uuid, reason: z.string().max(MAX_REASON), details: z.string().max(MAX_DETAILS).default("") }));
    await asUser(user.id, (tx) => tx`
      insert into public.blocks (blocker_id, blocked_id, reason, details)
      values (${user.id}, ${input.blocked_id}, ${input.reason}::public.block_reason, ${input.details.trim() || null})
      on conflict do nothing`);
    return c.json({ ok: true });
  })

  // ---------------- Grupos ----------------
  .get("/groups/:id", async (c) => {
    const user = requireUser(c);
    const id = uuid.parse(c.req.param("id"));
    const [row] = await asUser(user.id, (tx) => tx`
      select id, name, owner_id, house_rules, housewarming_at, housewarming_note, looking, zone, budget_pp, signal_key
        from public.group_chats where id = ${id}`);
    if (!row) return fail(HTTP.notFound, "not_found", "Grupo no encontrado.");
    return c.json({ group: row });
  })

  .get("/groups/:id/messages", async (c) => {
    const user = requireUser(c);
    const id = uuid.parse(c.req.param("id"));
    const { before, limit } = query(c, page);
    const rows = await asUser(user.id, async (tx) => {
      await assertMember(tx, id);
      return tx<{ msg: unknown }[]>`
        select ${tx.unsafe(GROUP_JSON)} as msg from public.group_messages m
         where m.group_id = ${id} and (${before ?? null}::timestamptz is null or m.created_at < ${before ?? null}::timestamptz)
         order by m.created_at desc limit ${limit + 1}`;
    });
    return c.json({ messages: rows.slice(0, limit).map((r) => r.msg).reverse(), hasMore: rows.length > limit });
  })

  .post("/groups/:id/messages", async (c) => {
    const user = requireUser(c);
    const id = uuid.parse(c.req.param("id"));
    await enforce(`msg:${user.id}`, LIMITS.message);
    const out = await readOutgoing(c, user.id, false);
    const [row] = await asUser(user.id, async (tx) => {
      await assertMember(tx, id);
      return tx<{ id: string }[]>`
        insert into public.group_messages (group_id, sender_id, content, reply_to, image_path)
        values (${id}, ${user.id}, ${out.content}, ${out.replyTo}, ${out.image?.path ?? null}) returning id`;
    });
    return c.json({ id: row?.id });
  })

  .delete("/group-messages/:id", async (c) => {
    const user = requireUser(c);
    const id = uuid.parse(c.req.param("id"));
    const [row] = await asUser(user.id, (tx) => tx`
      update public.group_messages set content = '', deleted_at = now()
       where id = ${id} and sender_id = ${user.id} and deleted_at is null returning id`);
    if (!row) return fail(HTTP.notFound, "not_found", "Mensaje no encontrado.");
    return c.json({ ok: true });
  })

  .post("/group-messages/:id/reactions", async (c) => {
    const user = requireUser(c);
    const id = uuid.parse(c.req.param("id"));
    const { emoji } = await body(c, z.object({ emoji: z.string().min(1).max(MAX_EMOJI) }));
    const active = await asUser(user.id, async (tx) => {
      const removed = await tx`delete from public.group_message_reactions where message_id = ${id} and user_id = ${user.id} and emoji = ${emoji} returning 1`;
      if (removed.length) return false;
      await tx`insert into public.group_message_reactions (message_id, user_id, emoji) values (${id}, ${user.id}, ${emoji})`;
      return true;
    });
    return c.json({ active });
  })

  // ---------------- Adjuntos privados ----------------
  .get("/media/:scope/:id", async (c) => {
    const user = requireUser(c);
    const scope = z.enum(["m", "g"]).parse(c.req.param("scope"));
    const id = uuid.parse(c.req.param("id"));
    const kind = z.enum(["image", "audio"]).parse(c.req.query("k") ?? "image");
    const [row] = await asUser(user.id, (tx) =>
      scope === "m"
        ? tx<{ path: string | null }[]>`select ${kind === "image" ? tx`image_path` : tx`audio_path`} as path from public.messages where id = ${id}`
        : tx<{ path: string | null }[]>`select image_path as path from public.group_messages where id = ${id}`,
    );
    if (!row?.path) return fail(HTTP.notFound, "not_found", "Archivo no encontrado.");
    c.header("Cache-Control", `private, max-age=${MEDIA_CACHE_S}`);
    return c.redirect(await signedUrl("chat", row.path, MEDIA_TTL_S));
  })

  // ---------------- Sondeo (si no hay tiempo real) ----------------
  .get("/sync", async (c) => {
    const user = requireUser(c);
    const [row] = await asUser(user.id, (tx) => tx`
      select
        (select count(*)::int from public.messages m join public.matches x on x.id = m.match_id
          where ${user.id} in (x.profile_a, x.profile_b) and m.sender_id <> ${user.id} and not m.read) as unread_messages,
        (select count(*)::int from public.notifications n where n.user_id = ${user.id} and not n.read) as unread_notifications,
        (select max(m.created_at) from public.messages m join public.matches x on x.id = m.match_id
          where ${user.id} in (x.profile_a, x.profile_b)) as last_message_at,
        (select max(g.created_at) from public.group_messages g where public.is_group_member(g.group_id)) as last_group_message_at,
        (select max(n.created_at) from public.notifications n where n.user_id = ${user.id}) as last_notification_at`);
    return c.json(row);
  })
  // ---------------- Respuestas rápidas ----------------
  .get("/quick-replies", async (c) => {
    const user = requireUser(c);
    const rows = await asUser(user.id, (tx) => tx`
      select id, body from public.quick_replies where user_id = ${user.id} order by created_at`);
    return c.json({ replies: rows });
  })

  .post("/quick-replies", async (c) => {
    const user = requireUser(c);
    const input = await body(c, z.object({ body: z.string().trim().min(1).max(MAX_QUICK_REPLY) }));
    const [row] = await asUser(user.id, (tx) => tx`
      insert into public.quick_replies (user_id, body) values (${user.id}, ${input.body}) returning id, body`);
    return c.json(row);
  })

  .delete("/quick-replies/:id", async (c) => {
    const user = requireUser(c);
    const id = uuid.parse(c.req.param("id"));
    await asUser(user.id, (tx) => tx`delete from public.quick_replies where id = ${id} and user_id = ${user.id}`);
    return c.json({ ok: true });
  });
