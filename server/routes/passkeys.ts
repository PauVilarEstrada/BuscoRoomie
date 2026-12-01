/**
 * /api/auth/passkeys — inicio de sesión sin contraseña con passkeys (WebAuthn):
 * huella, Face ID, Windows Hello o llave de seguridad. La clave privada nunca
 * sale del dispositivo; el servidor solo guarda la clave pública.
 */
import { Hono } from "hono";
import { z } from "zod";
import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
  type AuthenticationResponseJSON,
  type AuthenticatorTransportFuture,
  type RegistrationResponseJSON,
} from "@simplewebauthn/server";
import { sql } from "../db.js";
import { env } from "../env.js";
import { body, fail, HTTP, requireUser, type AppEnv, type Ctx } from "../http.js";
import { audit } from "../security/audit.js";
import { enforce, LIMITS } from "../security/rateLimit.js";
import { createSession } from "../security/session.js";

const RP_NAME = "Convivo";
const CHALLENGE_TTL_MS = 300_000; // 5 min
const MAX_NAME = 60;
const MAX_PASSKEYS = 10;

function relyingParty(c: Ctx) {
  const origin = env().APP_ORIGIN ?? c.req.header("origin") ?? new URL(c.req.url).origin;
  return { origin, rpID: new URL(origin).hostname };
}

async function saveChallenge(challenge: string, purpose: "register" | "login", userId: string | null) {
  const [row] = await sql()<{ id: string }[]>`
    insert into app.webauthn_challenges (user_id, challenge, purpose, expires_at)
    values (${userId}, ${challenge}, ${purpose}, ${new Date(Date.now() + CHALLENGE_TTL_MS)}) returning id`;
  return row?.id ?? "";
}

/** Consume el reto (un solo uso) y lo devuelve si sigue vigente. */
async function takeChallenge(id: string, purpose: "register" | "login", userId: string | null) {
  const [row] = await sql()<{ challenge: string }[]>`
    delete from app.webauthn_challenges
     where id = ${id} and purpose = ${purpose} and expires_at > now()
       and (${userId}::uuid is null or user_id = ${userId}::uuid)
    returning challenge`;
  if (!row) fail(HTTP.badRequest, "challenge_expired", "La operación ha caducado. Vuelve a intentarlo.");
  return row?.challenge ?? "";
}

const responseSchema = z.object({ id: z.string(), rawId: z.string(), type: z.literal("public-key") }).passthrough();

export const passkeyRoutes = new Hono<AppEnv>()

  .get("/", async (c) => {
    const user = requireUser(c);
    const rows = await sql()`
      select id, name, device_type, backed_up, created_at, last_used_at from app.passkeys
       where user_id = ${user.id} order by created_at desc`;
    return c.json({ passkeys: rows });
  })

  .delete("/:id", async (c) => {
    const user = requireUser(c);
    await sql()`delete from app.passkeys where id = ${c.req.param("id")} and user_id = ${user.id}`;
    await audit("mfa_disabled", { userId: user.id, ip: c.get("ip"), meta: { passkey: "removed" } });
    return c.json({ ok: true });
  })

  // ---------------- Registro de una passkey (con sesión iniciada) ----------------
  .post("/register/options", async (c) => {
    const user = requireUser(c);
    const { rpID } = relyingParty(c);
    const existing = await sql()<{ id: string; transports: string[] }[]>`select id, transports from app.passkeys where user_id = ${user.id}`;
    if (existing.length >= MAX_PASSKEYS) fail(HTTP.badRequest, "too_many", `Máximo ${MAX_PASSKEYS} passkeys por cuenta.`);
    const options = await generateRegistrationOptions({
      rpName: RP_NAME,
      rpID,
      userName: user.email,
      userID: new TextEncoder().encode(user.id),
      attestationType: "none",
      excludeCredentials: existing.map((p) => ({ id: p.id, transports: p.transports as AuthenticatorTransportFuture[] })),
      authenticatorSelection: { residentKey: "required", userVerification: "preferred" },
    });
    const challengeId = await saveChallenge(options.challenge, "register", user.id);
    return c.json({ options, challengeId });
  })

  .post("/register/verify", async (c) => {
    const user = requireUser(c);
    const input = await body(c, z.object({ challengeId: z.string().uuid(), name: z.string().trim().max(MAX_NAME).default("Passkey"), response: responseSchema }));
    const { origin, rpID } = relyingParty(c);
    const expectedChallenge = await takeChallenge(input.challengeId, "register", user.id);
    const result = await verifyRegistrationResponse({
      response: input.response as unknown as RegistrationResponseJSON,
      expectedChallenge,
      expectedOrigin: origin,
      expectedRPID: rpID,
    }).catch(() => null);
    if (!result?.verified || !result.registrationInfo) return fail(HTTP.badRequest, "invalid_passkey", "No se pudo verificar la passkey.");
    const { credential, credentialDeviceType, credentialBackedUp } = result.registrationInfo;
    await sql()`
      insert into app.passkeys (id, user_id, public_key, counter, transports, device_type, backed_up, name)
      values (${credential.id}, ${user.id}, ${Buffer.from(credential.publicKey)}, ${credential.counter},
              ${credential.transports ?? []}, ${credentialDeviceType}, ${credentialBackedUp}, ${input.name || "Passkey"})`;
    await audit("mfa_enabled", { userId: user.id, ip: c.get("ip"), meta: { passkey: "added" } });
    return c.json({ ok: true });
  })

  // ---------------- Inicio de sesión con passkey (sin contraseña) ----------------
  .post("/login/options", async (c) => {
    await enforce(`passkey:${c.get("ip")}`, LIMITS.login);
    const { rpID } = relyingParty(c);
    const options = await generateAuthenticationOptions({ rpID, userVerification: "preferred" });
    const challengeId = await saveChallenge(options.challenge, "login", null);
    return c.json({ options, challengeId });
  })

  .post("/login/verify", async (c) => {
    const input = await body(c, z.object({ challengeId: z.string().uuid(), response: responseSchema }));
    await enforce(`passkey:${c.get("ip")}`, LIMITS.login);
    const { origin, rpID } = relyingParty(c);
    const expectedChallenge = await takeChallenge(input.challengeId, "login", null);
    const [key] = await sql()<{ id: string; user_id: string; public_key: Buffer; counter: string; transports: string[]; is_banned: boolean | null }[]>`
      select k.id, k.user_id, k.public_key, k.counter, k.transports, p.is_banned
        from app.passkeys k left join public.profiles p on p.id = k.user_id where k.id = ${input.response.id}`;
    if (!key) return fail(HTTP.unauthorized, "unknown_passkey", "Esta passkey no está registrada en Convivo.");
    if (key.is_banned) return fail(HTTP.forbidden, "banned", "Esta cuenta ha sido suspendida.");
    const result = await verifyAuthenticationResponse({
      response: input.response as unknown as AuthenticationResponseJSON,
      expectedChallenge,
      expectedOrigin: origin,
      expectedRPID: rpID,
      credential: { id: key.id, publicKey: new Uint8Array(key.public_key), counter: Number(key.counter), transports: key.transports as AuthenticatorTransportFuture[] },
    }).catch(() => null);
    if (!result?.verified) return fail(HTTP.unauthorized, "invalid_passkey", "No se pudo verificar la passkey.");
    await sql()`update app.passkeys set counter = ${result.authenticationInfo.newCounter}, last_used_at = now() where id = ${key.id}`;
    await createSession(c, key.user_id);
    await audit("login", { userId: key.user_id, ip: c.get("ip"), userAgent: c.get("userAgent"), meta: { passkey: true } });
    return c.json({ ok: true });
  });
