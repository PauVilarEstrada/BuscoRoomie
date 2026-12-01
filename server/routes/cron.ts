/**
 * /api/cron/* — tareas programadas con Vercel Cron (vercel.json → crons).
 * Vercel envía "Authorization: Bearer <CRON_SECRET>".
 */
import { Hono } from "hono";
import { env } from "../env.js";
import { fail, HTTP, type AppEnv, type Ctx } from "../http.js";
import { safeEqual } from "../security/crypto.js";
import { purgeExpiredSessions } from "../security/session.js";

function requireCron(c: Ctx) {
  const secret = env().CRON_SECRET;
  const header = c.req.header("authorization") ?? "";
  if (!secret || !safeEqual(header, `Bearer ${secret}`)) fail(HTTP.unauthorized, "unauthorized", "No autorizado.");
}

export const cronRoutes = new Hono<AppEnv>().get("/cleanup", async (c) => {
  requireCron(c);
  await purgeExpiredSessions();
  return c.json({ ok: true });
});
