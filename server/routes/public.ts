/**
 * Endpoints públicos sin sesión: formulario de contacto (con antispam) y
 * analítica de visitas sin cookies, sin IP y sin identificadores.
 */
import { Hono } from "hono";
import { z } from "zod";
import { sql } from "../db.js";
import { verifySecrets } from "../env.js";
import { body, fail, HTTP, type AppEnv } from "../http.js";
import { isMailConfigured, sendMail } from "../mail.js";
import { isLang, MAIL, negotiate, render } from "../messages.js";
import { verifyPow } from "../security/crypto.js";
import { enforce, LIMITS } from "../security/rateLimit.js";

const MAX_NAME = 80;
const MAX_EMAIL = 200;
const MAX_SUBJECT = 150;
const MIN_MESSAGE = 10;
const MAX_MESSAGE = 4000;
const MAX_LANG = 8;
const MAX_NONCE = 40;
const MAX_PATH = 160;
const MAX_REFERRER = 120;
const MIN_FILL_MS = 2500; // un humano tarda más que esto en rellenar el formulario
const LINK_LIMIT = 3; // más enlaces que esto en el mensaje = casi seguro spam
const NO_CONTENT = 204;

const pow = z.object({
  challenge: z.object({ salt: z.string(), bits: z.number().int(), exp: z.number(), sig: z.string() }),
  nonce: z.string().max(MAX_NONCE),
});

// Enlaces http(s) en un texto: "mira https://x.com y http://y.com" → 2.
// https://regex101.com/?flavor=javascript&regex=https%3F%3A%5C%2F%5C%2F&flags=gi&testString=mira%20https%3A%2F%2Fx.com%20y%20http%3A%2F%2Fy.com
const LINKS = /https?:\/\//gi;

const contact = z.object({
  name: z.string().trim().min(1).max(MAX_NAME),
  email: z.string().trim().toLowerCase().email().max(MAX_EMAIL),
  subject: z.string().trim().min(1).max(MAX_SUBJECT),
  message: z.string().trim().min(MIN_MESSAGE).max(MAX_MESSAGE),
  lang: z.string().max(MAX_LANG).optional(),
  accept: z.literal(true),
  /** Campo trampa: invisible para personas; los bots lo rellenan. */
  website: z.string().max(MAX_MESSAGE).optional(),
  /** Milisegundos desde que se abrió el formulario. */
  elapsed: z.number().int().min(0),
  pow,
});

// "Mobile", "iPad", "Tablet": se clasifica el dispositivo sin guardar el user-agent.
// https://regex101.com/?flavor=javascript&regex=ipad%7Ctablet&flags=i&testString=Mozilla%20iPad
const TABLET = /ipad|tablet|playbook|silk/i;
// https://regex101.com/?flavor=javascript&regex=mobi%7Candroid%7Ciphone&flags=i&testString=Mozilla%20Android
const MOBILE = /mobi|android|iphone/i;

function deviceClass(ua: string): "mobile" | "tablet" | "desktop" {
  if (TABLET.test(ua)) return "tablet";
  return MOBILE.test(ua) ? "mobile" : "desktop";
}

export const publicRoutes = new Hono<AppEnv>()

  .post("/contact", async (c) => {
    await enforce(`contact:${c.get("ip")}`, LIMITS.contact);
    const input = await body(c, contact);
    // Honeypot y tiempo mínimo: se responde "ok" para no dar pistas al bot.
    if (input.website || input.elapsed < MIN_FILL_MS) return c.json({ ok: true });
    if (!verifySecrets().some((k) => verifyPow(k, input.pow.challenge, input.pow.nonce))) {
      return fail(HTTP.badRequest, "captcha_failed", "La verificación anti-bots ha caducado. Vuelve a intentarlo.");
    }
    if ((input.message.match(LINKS) ?? []).length > LINK_LIMIT) {
      return fail(HTTP.badRequest, "too_many_links", "El mensaje tiene demasiados enlaces.");
    }
    const lang = isLang(input.lang) ? input.lang : negotiate(c.req.header("accept-language"));
    await sql()`
      insert into public.support_tickets (user_id, email, subject, message, lang, source, contact_name)
      values (null, ${input.email}, ${input.subject}, ${input.message}, ${lang}, 'contact', ${input.name})`;
    if (isMailConfigured()) {
      await sendMail({
        to: input.email,
        subject: render(MAIL.contactAckSubject, lang),
        text: render(MAIL.contactAckBody, lang, { name: input.name, message: input.message.slice(0, 300) }),
      }).catch(() => undefined);
    }
    return c.json({ ok: true });
  })

  /**
   * Una visita a una página pública. Solo contadores agregados por día:
   * ruta, dominio de procedencia, tipo de dispositivo e idioma. Sin IP, sin
   * user-agent completo, sin cookies. Respeta DNT y Global Privacy Control.
   */
  .post("/hit", async (c) => {
    if (c.req.header("dnt") === "1" || c.req.header("sec-gpc") === "1") return c.body(null, NO_CONTENT);
    await enforce(`hit:${c.get("ip")}`, LIMITS.hit);
    const input = await c.req.json().catch(() => null) as { path?: unknown; referrer?: unknown; lang?: unknown } | null;
    const path = typeof input?.path === "string" ? input.path.split("?")[0]!.slice(0, MAX_PATH) : "";
    if (!path.startsWith("/") || path.startsWith("/app")) return c.body(null, NO_CONTENT);
    const referrer = (() => {
      try { return typeof input?.referrer === "string" && input.referrer ? new URL(input.referrer).hostname.slice(0, MAX_REFERRER) : ""; } catch { return ""; }
    })();
    const self = new URL(c.req.url).hostname;
    const lang = isLang(input?.lang) ? input.lang : negotiate(c.req.header("accept-language"));
    await sql()`select app.add_web_view(${path}, ${referrer === self ? "" : referrer}, ${deviceClass(c.get("userAgent"))}, ${lang}, ${""})`;
    return c.body(null, NO_CONTENT);
  });
