/**
 * Sesiones propias.
 *  · Cookie httpOnly + Secure + SameSite=Lax con un token opaco aleatorio.
 *  · En BD solo se guarda SHA-256(token): un volcado de la BD no permite
 *    suplantar sesiones.
 *  · Caducidad deslizante (30 días) con renovación como mucho cada hora.
 */
import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import { sql } from "../db.js";
import { isProd } from "../env.js";
import type { Ctx, SessionUser } from "../http.js";
import { randomToken, sha256 } from "./crypto.js";
import { rememberDevice } from "./devices.js";

const DAY_MS = 86_400_000;
const HOUR_MS = 3_600_000;
const SESSION_DAYS = 30;
const SESSION_TTL_MS = SESSION_DAYS * DAY_MS;
const MAX_USER_AGENT = 300;

export const cookieName = () => (isProd() ? "__Host-cv_sid" : "cv_sid");

interface SessionRow {
  session_id: string;
  last_seen_at: Date;
  id: string;
  email: string;
  email_confirmed_at: Date | null;
  mfa_enabled_at: Date | null;
  must_change_password: boolean;
  signal_key: string;
  is_admin: boolean | null;
}

export async function createSession(c: Ctx, userId: string): Promise<void> {
  const token = randomToken();
  const expires = new Date(Date.now() + SESSION_TTL_MS);
  await sql()`
    insert into app.sessions (user_id, token_hash, ip, user_agent, expires_at)
    values (${userId}, ${sha256(token)}, ${c.get("ip")}, ${c.get("userAgent").slice(0, MAX_USER_AGENT)}, ${expires})
  `;
  await sql()`update app.users set last_sign_in_at = now() where id = ${userId}`;
  await rememberDevice(c, userId);
  setCookie(c, cookieName(), token, {
    httpOnly: true,
    secure: isProd(),
    sameSite: "Lax",
    path: "/",
    expires,
  });
}

/** Lee la cookie y devuelve el usuario de la sesión (o null). */
export async function loadSession(c: Ctx): Promise<SessionUser | null> {
  const token = getCookie(c, cookieName());
  if (!token) return null;
  const [row] = await sql()<SessionRow[]>`
    select s.id as session_id, s.last_seen_at, u.id, u.email::text as email,
           u.email_confirmed_at, u.mfa_enabled_at, u.must_change_password, u.signal_key, p.is_admin
      from app.sessions s
      join app.users u on u.id = s.user_id
      left join public.profiles p on p.id = u.id
     where s.token_hash = ${sha256(token)} and s.expires_at > now()
  `;
  if (!row) {
    deleteCookie(c, cookieName(), { path: "/", secure: isProd() });
    return null;
  }
  if (Date.now() - row.last_seen_at.getTime() > HOUR_MS) {
    await sql()`
      update app.sessions set last_seen_at = now(), expires_at = ${new Date(Date.now() + SESSION_TTL_MS)}
       where id = ${row.session_id}
    `;
  }
  return {
    id: row.id,
    email: row.email,
    sessionId: row.session_id,
    emailConfirmed: row.email_confirmed_at !== null,
    mfaEnabled: row.mfa_enabled_at !== null,
    mustChangePassword: row.must_change_password,
    signalKey: row.signal_key,
    isAdmin: Boolean(row.is_admin),
    // Los administradores deben activar la verificación en dos pasos.
    mfaSetupRequired: Boolean(row.is_admin) && row.mfa_enabled_at === null,
  };
}

export async function destroySession(c: Ctx, sessionId: string): Promise<void> {
  await sql()`delete from app.sessions where id = ${sessionId}`;
  deleteCookie(c, cookieName(), { path: "/", secure: isProd() });
}

/** Cierra todas las sesiones del usuario salvo (opcionalmente) la actual. */
export async function revokeOtherSessions(userId: string, keepSessionId?: string): Promise<void> {
  await sql()`
    delete from app.sessions where user_id = ${userId}
       and (${keepSessionId ?? null}::uuid is null or id <> ${keepSessionId ?? null}::uuid)
  `;
}

export async function purgeExpiredSessions(): Promise<void> {
  await sql()`delete from app.sessions where expires_at < now()`;
  await sql()`delete from app.auth_tokens where expires_at < now() - interval '1 day'`;
  await sql()`delete from app.rate_limits where window_start < now() - interval '1 day'`;
}
