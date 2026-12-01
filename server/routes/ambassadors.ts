/**
 * Programa de embajadores universitarios: solicitud, estado y estadísticas
 * de invitaciones. La revisión la hace el panel de administración.
 */
import { Hono } from "hono";
import { z } from "zod";
import { asUser, sql } from "../db.js";
import { body, fail, HTTP, requireUser, type AppEnv } from "../http.js";

const MAX_UNIVERSITY = 120;
const MAX_MOTIVATION = 1000;
const MAX_INSTAGRAM = 60;

export const ambassadorRoutes = new Hono<AppEnv>()
  .get("/ambassadors/me", async (c) => {
    const user = requireUser(c);
    const [row] = await asUser(user.id, (tx) => tx`
      select a.university, a.motivation, a.instagram, a.status, a.created_at, a.reviewed_at,
             p.referral_code, p.referrals_count
        from public.profiles p left join public.ambassadors a on a.user_id = p.id
       where p.id = ${user.id}`);
    return c.json({ application: row?.status ? row : null, referral_code: row?.referral_code ?? null, referrals: row?.referrals_count ?? 0 });
  })

  .post("/ambassadors", async (c) => {
    const user = requireUser(c);
    const input = await body(c, z.object({
      university: z.string().trim().min(2).max(MAX_UNIVERSITY),
      motivation: z.string().trim().max(MAX_MOTIVATION).default(""),
      instagram: z.string().trim().max(MAX_INSTAGRAM).nullable().default(null),
    }));
    const [profile] = await sql()`select 1 from public.profiles where id = ${user.id} and role is not null`;
    if (!profile) return fail(HTTP.badRequest, "no_profile", "Completa tu perfil antes de solicitarlo.");
    const [row] = await sql()`
      insert into public.ambassadors (user_id, university, motivation, instagram)
      values (${user.id}, ${input.university}, ${input.motivation}, ${input.instagram || null})
      on conflict (user_id) do update set university = excluded.university, motivation = excluded.motivation,
        instagram = excluded.instagram, status = 'pending', created_at = now(), reviewed_at = null
      where public.ambassadors.status = 'rejected'
      returning status`;
    if (!row) return fail(HTTP.conflict, "already_applied", "Ya tienes una solicitud en curso o aprobada.");
    return c.json({ ok: true });
  });
