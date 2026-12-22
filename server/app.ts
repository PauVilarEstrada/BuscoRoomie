/**
 * Aplicación HTTP (Hono). La misma app corre en Vercel Functions
 * (api/[[...route]].ts) y en local (server/dev.ts).
 */
import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { env, isProd } from "./env.js";
import { AppError, fail, HTTP, type AppEnv } from "./http.js";
import { loadSession } from "./security/session.js";
import { recordError } from "./errors.js";
import { deliverPending } from "./notify.js";
import { enforce, LIMITS } from "./security/rateLimit.js";
import { z, ZodError } from "zod";
import { publicBase } from "./storage.js";
import { adminRoutes } from "./routes/admin.js";
import { authRoutes } from "./routes/auth.js";
import { passkeyRoutes } from "./routes/passkeys.js";
import { chatRoutes } from "./routes/chat.js";
import { metricsMiddleware } from "./metrics.js";
import { ambassadorRoutes } from "./routes/ambassadors.js";
import { cronRoutes } from "./routes/cron.js";
import { dataRoutes } from "./routes/data.js";
import { fileRoutes } from "./routes/files.js";
import { profileRoutes } from "./routes/profile.js";
import { rpcRoutes } from "./routes/rpc.js";
import { verificationRoutes } from "./routes/verification.js";
import { publicRoutes } from "./routes/public.js";
import { seoRoutes } from "./routes/seo.js";

const MAX_BODY_BYTES = 8_388_608; // 8 MiB
const MAX_UA = 300;
const MAX_ERROR_FIELD = 1000;
const STACK_FACTOR = 4;
const MAX_CSP_REPORTS = 10;
const HTTP_NO_CONTENT = 204;
const EXTENSION_SCHEMES = ["chrome-extension:", "moz-extension:", "safari-extension:", "safari-web-extension:", "ms-browser-extension:"];
const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

// Mensajes de error de Postgres lanzados con RAISE EXCEPTION (código P0001) se
// muestran al usuario: son reglas de negocio ("Límite diario alcanzado"…).
const PG_RAISE = "P0001";
const PG_CHECK = "23514";
const PG_UNIQUE = "23505";
const PG_RLS = "42501";
const PG_BAD_INPUT = ["22P02", "22007", "22008", "23502", "23503"]; // formato, fecha, nulo obligatorio, referencia inexistente

function clientIp(headers: Headers): string {
  const fwd = headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return fwd || headers.get("x-real-ip") || "unknown";
}

export function createApp() {
  const app = new Hono<AppEnv>().basePath("/api");

  // Latencia por endpoint (panel de administración → Rendimiento)
  app.use("*", metricsMiddleware);

  // Contexto de la petición + cabeceras de seguridad para las respuestas de la API
  app.use("*", async (c, next) => {
    c.set("ip", clientIp(c.req.raw.headers));
    c.set("userAgent", (c.req.header("user-agent") ?? "").slice(0, MAX_UA));
    await next();
    c.header("Cache-Control", c.res.headers.get("Cache-Control") ?? "no-store");
    c.header("X-Content-Type-Options", "nosniff");
    c.header("Referrer-Policy", "strict-origin-when-cross-origin");
    c.header("Cross-Origin-Resource-Policy", "same-origin");
  });

  // CSRF: toda petición que modifica datos debe venir de nuestro propio origen.
  // (Además la cookie es SameSite=Lax y el cuerpo es JSON o multipart.)
  app.use("*", async (c, next) => {
    // Los informes CSP los envía el navegador sin Origin y no modifican datos del usuario.
    if (!SAFE_METHODS.has(c.req.method) && !c.req.path.startsWith("/api/cron/") && c.req.path !== "/api/csp-report") {
      const allowed = env().APP_ORIGIN ?? new URL(c.req.url).origin;
      const origin = c.req.header("origin");
      if (isProd() && origin !== allowed) fail(HTTP.forbidden, "bad_origin", "Origen no permitido.");
      if (!isProd() && origin && origin !== allowed && !origin.startsWith("http://localhost")) {
        fail(HTTP.forbidden, "bad_origin", "Origen no permitido.");
      }
    }
    await next();
  });

  app.use("*", bodyLimit({ maxSize: MAX_BODY_BYTES, onError: () => fail(HTTP.payloadTooLarge, "too_large", "El archivo es demasiado grande.") }));

  app.use("*", async (c, next) => {
    c.set("user", await loadSession(c));
    await next();
    // Tras cualquier escritura, entrega las notificaciones que haya generado la BD
    // (likes, matches, mensajes…). Así no hace falta un proceso aparte ni un cron por minuto.
    if (!SAFE_METHODS.has(c.req.method) && c.res.status < HTTP.badRequest && !c.req.path.startsWith("/api/cron/")) {
      await deliverPending(env().APP_ORIGIN ?? new URL(c.req.url).origin);
    }
  });

  // Hasta cambiar la contraseña temporal (o, si eres admin, activar el doble factor), solo se permite /api/auth.
  app.use("*", async (c, next) => {
    const user = c.get("user");
    if (user?.mustChangePassword && !c.req.path.startsWith("/api/auth/")) {
      fail(HTTP.forbidden, "must_change_password", "Debes cambiar tu contraseña temporal antes de continuar.");
    }
    if (user?.mfaSetupRequired && !c.req.path.startsWith("/api/auth/")) {
      fail(HTTP.forbidden, "mfa_setup_required", "Las cuentas de administración deben activar la verificación en dos pasos.");
    }
    await next();
  });

  app.get("/health", (c) => c.json({ ok: true }));

  // Errores del navegador (ErrorBoundary, window.onerror, promesas sin capturar)
  app.post("/errors", async (c) => {
    await enforce(`errors:${c.get("ip")}`, LIMITS.report);
    const input = z.object({
      message: z.string().min(1).max(MAX_ERROR_FIELD),
      stack: z.string().max(MAX_ERROR_FIELD * STACK_FACTOR).nullish(),
      url: z.string().max(MAX_ERROR_FIELD).nullish(),
    }).safeParse(await c.req.json().catch(() => null));
    if (input.success) {
      await recordError({ source: "client", ...input.data, userAgent: c.get("userAgent"), userId: c.get("user")?.id });
    }
    return c.json({ ok: true });
  });
  /**
   * Informes de violación de CSP (report-uri y Reporting API). Se agrupan por
   * directiva y origen bloqueado; se descartan los de extensiones del navegador.
   */
  app.post("/csp-report", async (c) => {
    await enforce(`csp:${c.get("ip")}`, LIMITS.report);
    const raw = await c.req.json().catch(() => null) as unknown;
    const reports = (Array.isArray(raw) ? raw.map((r: { body?: unknown }) => r?.body) : [(raw as { "csp-report"?: unknown } | null)?.["csp-report"]])
      .filter((r): r is Record<string, unknown> => Boolean(r) && typeof r === "object")
      .slice(0, MAX_CSP_REPORTS);
    await Promise.all(reports.map(async (r) => {
      const directive = String(r["effectiveDirective"] ?? r["effective-directive"] ?? r["violated-directive"] ?? "?");
      const blocked = String(r["blockedURL"] ?? r["blocked-uri"] ?? "inline");
      const source = String(r["sourceFile"] ?? r["source-file"] ?? "");
      if (EXTENSION_SCHEMES.some((p) => blocked.startsWith(p) || source.startsWith(p))) return;
      const host = (() => { try { return new URL(blocked).host || blocked; } catch { return blocked; } })();
      await recordError({
        source: "csp",
        message: `CSP ${directive} bloqueó ${host}`.slice(0, MAX_ERROR_FIELD),
        stack: JSON.stringify(r).slice(0, MAX_ERROR_FIELD),
        url: String(r["documentURL"] ?? r["document-uri"] ?? ""),
        userAgent: c.get("userAgent"),
      });
    }));
    return c.body(null, HTTP_NO_CONTENT);
  });
  app.get("/config", (c) =>
    c.json({
      photosBase: publicBase(),
      vapidPublicKey: env().VAPID_PUBLIC_KEY ?? null,
      iceServers: [
        { urls: env().STUN_URLS.split(",").map((u) => u.trim()).filter(Boolean) },
        ...(env().TURN_URL ? [{ urls: env().TURN_URL, username: env().TURN_USERNAME, credential: env().TURN_CREDENTIAL }] : []),
      ],
      realtime: env().SUPABASE_URL && env().SUPABASE_ANON_KEY
        ? { url: env().SUPABASE_URL, key: env().SUPABASE_ANON_KEY }
        : null,
    }),
  );

  app.route("/auth/passkeys", passkeyRoutes);
  app.route("/auth", authRoutes);
  app.route("/rpc", rpcRoutes);
  app.route("/admin", adminRoutes);
  app.route("/cron", cronRoutes);
  app.route("/files", fileRoutes);
  app.route("/", profileRoutes);
  app.route("/", chatRoutes);
  app.route("/", ambassadorRoutes);
  app.route("/", dataRoutes);
  app.route("/", verificationRoutes);
  app.route("/seo", seoRoutes);
  app.route("/", publicRoutes);

  app.notFound((c) => c.json({ error: "not_found", message: "No encontrado." }, HTTP.notFound));

  app.onError((err, c) => {
    if (err instanceof AppError) return c.json({ error: err.code, message: err.message }, err.status);
    if (err instanceof ZodError) return c.json({ error: "invalid", message: "Datos no válidos." }, HTTP.badRequest);
    const pg = err as { code?: string; message?: string };
    if (pg.code === PG_RAISE) return c.json({ error: "rule", message: pg.message }, HTTP.badRequest);
    if (pg.code === PG_CHECK) return c.json({ error: "invalid", message: "Algún dato no es válido." }, HTTP.badRequest);
    if (pg.code === PG_UNIQUE) return c.json({ error: "duplicate", message: "Eso ya existe." }, HTTP.conflict);
    if (pg.code && PG_BAD_INPUT.includes(pg.code)) return c.json({ error: "invalid", message: "Algún dato no es válido." }, HTTP.badRequest);
    if (pg.code === PG_RLS) return c.json({ error: "forbidden", message: "No tienes permiso para hacer eso." }, HTTP.forbidden);
    console.error("[api]", c.req.method, c.req.path, err);
    const e = err as Error;
    void recordError({
      source: "server",
      message: `${c.req.method} ${c.req.routePath}: ${e.message ?? String(err)}`,
      stack: e.stack,
      url: c.req.path,
      userAgent: c.get("userAgent"),
      userId: c.get("user")?.id,
    });
    return c.json({ error: "server", message: "Algo ha fallado. Inténtalo de nuevo." }, HTTP.server);
  });

  return app;
}
