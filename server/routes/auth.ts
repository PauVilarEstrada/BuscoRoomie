/**
 * /api/auth — registro, inicio de sesión, MFA, recuperación y sesiones.
 *
 * Defensas:
 *  · Captcha propio (prueba de trabajo) en registro y recuperación.
 *  · Límite por IP y por email; bloqueo temporal tras fallos repetidos.
 *  · Tiempo constante cuando el email no existe (sin enumeración por timing).
 *  · Todos los tokens son de un solo uso y se guardan hasheados.
 */
import { isLang, MAIL, negotiate, render, type Lang } from "../messages.js";
import { Hono } from "hono";
import { z } from "zod";
import { sql } from "../db.js";
import { env, verifySecrets } from "../env.js";
import { body, fail, HTTP, requireUser, type AppEnv, type Ctx, type SessionUser } from "../http.js";
import { isMailConfigured, sendMail } from "../mail.js";
import { audit } from "../security/audit.js";
import {
  generateTotpSecret,
  getDummyHash,
  hashPassword,
  issuePow,
  needsRehash,
  randomToken,
  sha256,
  verifyPassword,
  verifyPow,
  verifyTotp,
} from "../security/crypto.js";
import { PASSWORD_MAX, passwordProblem } from "../security/passwordPolicy.js";
import { enforce, LIMITS, reset } from "../security/rateLimit.js";
import { createSession, destroySession, revokeOtherSessions } from "../security/session.js";

const MAX_FAILED_LOGINS = 8;
const LOCK_MINUTES = 15;
const MINUTE_MS = 60_000;
const HOUR_MS = 3_600_000;
const MAX_TOKEN = 100;
const MAX_NONCE = 32;
const MAX_CODE = 32;
const MAX_TOTP_INPUT = 16;
const RESET_TTL_MIN = 30;
const VERIFY_TTL_HOURS = 48;
const MFA_CHALLENGE_TTL_MIN = 5;
const RECOVERY_CODES = 8;
const RECOVERY_CODE_BYTES = 5;
const MAX_EMAIL = 254;
const ISSUER = "Convivo";

const email = z.string().trim().toLowerCase().email().max(MAX_EMAIL);
const LANG_MAX = 8;
const password = z.string().min(1).max(PASSWORD_MAX);
const pow = z.object({
  challenge: z.object({ salt: z.string(), bits: z.number().int(), exp: z.number(), sig: z.string() }),
  nonce: z.string().max(MAX_NONCE),
});

const origin = (c: Ctx) => env().APP_ORIGIN ?? new URL(c.req.url).origin;
const meta = (c: Ctx) => ({ ip: c.get("ip"), userAgent: c.get("userAgent") });

function checkPow(input: z.infer<typeof pow>) {
  if (!verifySecrets().some((k) => verifyPow(k, input.challenge, input.nonce))) {
    fail(HTTP.badRequest, "captcha_failed", "La verificación anti-bots ha caducado. Vuelve a intentarlo.");
  }
}

function publicUser(u: SessionUser) {
  const { sessionId: _session, ...rest } = u;
  return rest;
}

async function issueToken(userId: string, purpose: "reset_password" | "verify_email" | "mfa_challenge", ttlMs: number) {
  const token = randomToken();
  await sql()`
    insert into app.auth_tokens (user_id, purpose, token_hash, expires_at)
    values (${userId}, ${purpose}, ${sha256(token)}, ${new Date(Date.now() + ttlMs)})
  `;
  return token;
}

/** Consume un token válido y devuelve su usuario (o null). */
async function consumeToken(token: string, purpose: string): Promise<string | null> {
  const [row] = await sql()<{ user_id: string }[]>`
    update app.auth_tokens set used_at = now()
     where token_hash = ${sha256(token)} and purpose = ${purpose}
       and used_at is null and expires_at > now()
    returning user_id
  `;
  return row?.user_id ?? null;
}

/** Idioma del usuario: el guardado en su cuenta o, si no hay, el del navegador. */
async function userLang(c: Ctx, userId: string): Promise<Lang> {
  const [row] = await sql()<{ lang: string }[]>`select lang from app.users where id = ${userId}`;
  return isLang(row?.lang) ? row.lang : negotiate(c.req.header("accept-language"));
}

async function sendVerification(c: Ctx, userId: string, to: string) {
  const token = await issueToken(userId, "verify_email", VERIFY_TTL_HOURS * HOUR_MS);
  const lang = await userLang(c, userId);
  await sendMail({
    to,
    subject: render(MAIL.verifySubject, lang),
    text: render(MAIL.verifyBody, lang, { url: `${origin(c)}/auth/verify?token=${token}` }),
  });
}

export const authRoutes = new Hono<AppEnv>()

  .get("/challenge", (c) => c.json(issuePow(env().APP_SECRET)))

  .get("/me", (c) => {
    const user = c.get("user");
    return c.json({ user: user ? publicUser(user) : null, mailEnabled: isMailConfigured() });
  })

  .post("/register", async (c) => {
    const input = await body(c, z.object({ email, password, acceptTerms: z.literal(true), pow, lang: z.string().max(LANG_MAX).optional() }));
    await enforce(`register:${c.get("ip")}`, LIMITS.register);
    checkPow(input.pow);
    const problem = passwordProblem(input.password, input.email);
    if (problem) fail(HTTP.badRequest, "weak_password", problem);

    const hash = await hashPassword(input.password);
    const [user] = await sql()<{ id: string }[]>`
      insert into app.users (email, password_hash, lang) values (${input.email}, ${hash}, ${isLang(input.lang) ? input.lang : negotiate(c.req.header("accept-language"))})
      on conflict (email) do nothing
      returning id
    `;
    if (!user) return fail(HTTP.conflict, "email_taken", "Ya existe una cuenta con ese email. Inicia sesión o recupera tu contraseña.");

    await createSession(c, user.id);
    await audit("register", { userId: user.id, ...meta(c) });
    await sendVerification(c, user.id, input.email).catch(() => undefined);
    return c.json({ ok: true });
  })

  .post("/login", async (c) => {
    const input = await body(c, z.object({ email, password }));
    await enforce(`login-ip:${c.get("ip")}`, LIMITS.loginIp);
    await enforce(`login:${input.email}`, LIMITS.login);

    const [user] = await sql()<{
      id: string; password_hash: string; locked_until: Date | null; failed_logins: number;
      mfa_enabled_at: Date | null; is_banned: boolean | null;
    }[]>`
      select u.id, u.password_hash, u.locked_until, u.failed_logins, u.mfa_enabled_at, p.is_banned
        from app.users u left join public.profiles p on p.id = u.id
       where u.email = ${input.email}
    `;
    const ok = await verifyPassword(input.password, user?.password_hash ?? (await getDummyHash()));

    if (user?.locked_until && user.locked_until > new Date()) {
      await audit("login_locked", { userId: user.id, ...meta(c) });
      return fail(HTTP.tooMany, "locked", `Cuenta bloqueada temporalmente por intentos fallidos. Prueba en ${LOCK_MINUTES} minutos.`);
    }
    if (!user || !ok) {
      if (user) {
        const failed = user.failed_logins + 1;
        const lock = failed >= MAX_FAILED_LOGINS ? new Date(Date.now() + LOCK_MINUTES * MINUTE_MS) : null;
        await sql()`update app.users set failed_logins = ${lock ? 0 : failed}, locked_until = ${lock} where id = ${user.id}`;
        await audit("login_failed", { userId: user.id, ...meta(c) });
      }
      return fail(HTTP.unauthorized, "invalid_credentials", "Email o contraseña incorrectos.");
    }
    if (user.is_banned) {
      return fail(HTTP.forbidden, "banned", "Esta cuenta ha sido suspendida. Escríbenos si crees que es un error.");
    }

    await sql()`update app.users set failed_logins = 0, locked_until = null where id = ${user.id}`;
    await reset(`login:${input.email}`);
    if (needsRehash(user.password_hash)) {
      await sql()`update app.users set password_hash = ${await hashPassword(input.password)} where id = ${user.id}`;
    }

    if (user.mfa_enabled_at) {
      const challenge = await issueToken(user.id, "mfa_challenge", MFA_CHALLENGE_TTL_MIN * MINUTE_MS);
      return c.json({ mfaRequired: true, challenge });
    }
    await createSession(c, user.id);
    await audit("login", { userId: user.id, ...meta(c) });
    return c.json({ ok: true });
  })

  .post("/login/mfa", async (c) => {
    const input = await body(c, z.object({ challenge: z.string().max(MAX_TOKEN), code: z.string().max(MAX_CODE) }));
    await enforce(`mfa-ip:${c.get("ip")}`, LIMITS.mfa);
    const [row] = await sql()<{ user_id: string; mfa_secret: string }[]>`
      select t.user_id, u.mfa_secret from app.auth_tokens t join app.users u on u.id = t.user_id
       where t.token_hash = ${sha256(input.challenge)} and t.purpose = 'mfa_challenge'
         and t.used_at is null and t.expires_at > now()
    `;
    if (!row) return fail(HTTP.unauthorized, "challenge_expired", "La verificación ha caducado. Vuelve a iniciar sesión.");

    let valid = verifyTotp(row.mfa_secret, input.code);
    if (!valid) {
      const [used] = await sql()`
        update app.mfa_recovery_codes set used_at = now()
         where user_id = ${row.user_id} and code_hash = ${sha256(input.code.trim().toUpperCase())} and used_at is null
        returning 1
      `;
      valid = Boolean(used);
      if (valid) await audit("mfa_recovery_used", { userId: row.user_id, ...meta(c) });
    }
    if (!valid) return fail(HTTP.unauthorized, "invalid_code", "Código incorrecto.");

    await consumeToken(input.challenge, "mfa_challenge");
    await createSession(c, row.user_id);
    await audit("login", { userId: row.user_id, ...meta(c), meta: { mfa: true } });
    return c.json({ ok: true });
  })

  .post("/logout", async (c) => {
    const user = c.get("user");
    if (user) {
      await destroySession(c, user.sessionId);
      await audit("logout", { userId: user.id, ...meta(c) });
    }
    return c.json({ ok: true });
  })

  .post("/password", async (c) => {
    const user = requireUser(c);
    const input = await body(c, z.object({ current: password, next: password }));
    await enforce(`password:${user.id}`, LIMITS.login);
    const [row] = await sql()<{ password_hash: string }[]>`select password_hash from app.users where id = ${user.id}`;
    if (!row || !(await verifyPassword(input.current, row.password_hash))) {
      return fail(HTTP.badRequest, "invalid_password", "La contraseña actual no es correcta.");
    }
    if (input.current === input.next) fail(HTTP.badRequest, "same_password", "La nueva contraseña debe ser distinta.");
    const problem = passwordProblem(input.next, user.email);
    if (problem) fail(HTTP.badRequest, "weak_password", problem);
    await sql()`
      update app.users set password_hash = ${await hashPassword(input.next)},
             must_change_password = false, password_changed_at = now()
       where id = ${user.id}
    `;
    await revokeOtherSessions(user.id, user.sessionId);
    await audit("password_changed", { userId: user.id, ...meta(c) });
    return c.json({ ok: true });
  })

  .post("/forgot", async (c) => {
    const input = await body(c, z.object({ email, pow }));
    await enforce(`forgot:${c.get("ip")}`, LIMITS.passwordReset);
    checkPow(input.pow);
    const [user] = await sql()<{ id: string }[]>`select id from app.users where email = ${input.email}`;
    if (user) {
      const token = await issueToken(user.id, "reset_password", RESET_TTL_MIN * MINUTE_MS);
      const lang = await userLang(c, user.id);
      await sendMail({
        to: input.email,
        subject: render(MAIL.resetSubject, lang),
        text: render(MAIL.resetBody, lang, { min: RESET_TTL_MIN, url: `${origin(c)}/auth/reset?token=${token}` }),
      });
      await audit("password_reset_requested", { userId: user.id, ...meta(c) });
    }
    // Misma respuesta exista o no la cuenta (no revela qué emails están registrados).
    return c.json({ ok: true, mailEnabled: isMailConfigured() });
  })

  .post("/reset", async (c) => {
    const input = await body(c, z.object({ token: z.string().max(MAX_TOKEN), password }));
    await enforce(`reset:${c.get("ip")}`, LIMITS.passwordReset);
    const [peek] = await sql()<{ email: string }[]>`
      select u.email::text as email from app.auth_tokens t join app.users u on u.id = t.user_id
       where t.token_hash = ${sha256(input.token)} and t.purpose = 'reset_password' and t.used_at is null and t.expires_at > now()
    `;
    if (!peek) return fail(HTTP.badRequest, "invalid_token", "El enlace no es válido o ha caducado. Pide uno nuevo.");
    const problem = passwordProblem(input.password, peek.email);
    if (problem) fail(HTTP.badRequest, "weak_password", problem);
    const userId = await consumeToken(input.token, "reset_password");
    if (!userId) return fail(HTTP.badRequest, "invalid_token", "El enlace no es válido o ha caducado. Pide uno nuevo.");
    await sql()`
      update app.users set password_hash = ${await hashPassword(input.password)}, must_change_password = false,
             password_changed_at = now(), failed_logins = 0, locked_until = null,
             email_confirmed_at = coalesce(email_confirmed_at, now())
       where id = ${userId}
    `;
    await revokeOtherSessions(userId);
    await audit("password_reset", { userId, ...meta(c) });
    return c.json({ ok: true });
  })

  .post("/verify-email", async (c) => {
    const input = await body(c, z.object({ token: z.string().max(MAX_TOKEN) }));
    const userId = await consumeToken(input.token, "verify_email");
    if (!userId) return fail(HTTP.badRequest, "invalid_token", "El enlace no es válido o ha caducado.");
    await sql()`update app.users set email_confirmed_at = coalesce(email_confirmed_at, now()) where id = ${userId}`;
    await audit("email_verified", { userId, ...meta(c) });
    return c.json({ ok: true });
  })

  .post("/verify-email/resend", async (c) => {
    const user = requireUser(c);
    await enforce(`verify-resend:${user.id}`, LIMITS.passwordReset);
    if (!user.emailConfirmed) await sendVerification(c, user.id, user.email);
    return c.json({ ok: true, mailEnabled: isMailConfigured() });
  })

  // ---------------- Verificación en dos pasos (TOTP) ----------------
  .post("/mfa/setup", async (c) => {
    const user = requireUser(c);
    if (user.mfaEnabled) fail(HTTP.conflict, "mfa_enabled", "La verificación en dos pasos ya está activa.");
    const secret = generateTotpSecret();
    await sql()`update app.users set mfa_secret = ${secret} where id = ${user.id}`;
    const label = encodeURIComponent(`${ISSUER}:${user.email}`);
    return c.json({ secret, uri: `otpauth://totp/${label}?secret=${secret}&issuer=${ISSUER}&algorithm=SHA1&digits=6&period=30` });
  })

  .post("/mfa/enable", async (c) => {
    const user = requireUser(c);
    const input = await body(c, z.object({ code: z.string().max(MAX_TOTP_INPUT) }));
    await enforce(`mfa:${user.id}`, LIMITS.mfa);
    const [row] = await sql()<{ mfa_secret: string | null }[]>`select mfa_secret from app.users where id = ${user.id}`;
    if (!row?.mfa_secret || !verifyTotp(row.mfa_secret, input.code)) {
      return fail(HTTP.badRequest, "invalid_code", "Código incorrecto. Revisa la hora de tu móvil y vuelve a probar.");
    }
    const codes = Array.from({ length: RECOVERY_CODES }, () => randomToken(RECOVERY_CODE_BYTES).toUpperCase());
    await sql().begin(async (tx) => {
      await tx`update app.users set mfa_enabled_at = now() where id = ${user.id}`;
      await tx`delete from app.mfa_recovery_codes where user_id = ${user.id}`;
      await Promise.all(codes.map((code) => tx`insert into app.mfa_recovery_codes (user_id, code_hash) values (${user.id}, ${sha256(code)})`));
    });
    await audit("mfa_enabled", { userId: user.id, ...meta(c) });
    return c.json({ recoveryCodes: codes });
  })

  .post("/mfa/disable", async (c) => {
    const user = requireUser(c);
    if (user.isAdmin) fail(HTTP.forbidden, "mfa_required", "Las cuentas de administración no pueden desactivar la verificación en dos pasos.");
    const input = await body(c, z.object({ password, code: z.string().max(MAX_TOTP_INPUT) }));
    await enforce(`mfa:${user.id}`, LIMITS.mfa);
    const [row] = await sql()<{ password_hash: string; mfa_secret: string | null }[]>`
      select password_hash, mfa_secret from app.users where id = ${user.id}`;
    const ok = row && (await verifyPassword(input.password, row.password_hash)) && row.mfa_secret && verifyTotp(row.mfa_secret, input.code);
    if (!ok) return fail(HTTP.badRequest, "invalid_code", "Contraseña o código incorrectos.");
    await sql()`update app.users set mfa_enabled_at = null, mfa_secret = null where id = ${user.id}`;
    await sql()`delete from app.mfa_recovery_codes where user_id = ${user.id}`;
    await audit("mfa_disabled", { userId: user.id, ...meta(c) });
    return c.json({ ok: true });
  })

  // ---------------- Sesiones abiertas ----------------
  .get("/sessions", async (c) => {
    const user = requireUser(c);
    const rows = await sql()<{ id: string; ip: string | null; user_agent: string | null; created_at: Date; last_seen_at: Date }[]>`
      select id, ip, user_agent, created_at, last_seen_at from app.sessions
       where user_id = ${user.id} and expires_at > now() order by last_seen_at desc
    `;
    return c.json(rows.map((r) => ({ ...r, current: r.id === user.sessionId })));
  })

  .delete("/sessions/:id", async (c) => {
    const user = requireUser(c);
    await sql()`delete from app.sessions where id = ${c.req.param("id")}::uuid and user_id = ${user.id}`;
    await audit("session_revoked", { userId: user.id, ...meta(c) });
    return c.json({ ok: true });
  })

  .post("/sessions/revoke-others", async (c) => {
    const user = requireUser(c);
    await revokeOtherSessions(user.id, user.sessionId);
    await audit("session_revoked", { userId: user.id, ...meta(c), meta: { all: true } });
    return c.json({ ok: true });
  });
