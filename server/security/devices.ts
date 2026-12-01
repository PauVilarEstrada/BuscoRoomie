/**
 * Dispositivos de confianza.
 *
 * El navegador genera un identificador aleatorio (localStorage) y lo envía en
 * la cabecera X-Device-Id al iniciar sesión. Guardamos solo HMAC(id): sirve
 * para avisar de inicios de sesión desde dispositivos nuevos y para detectar
 * varias cuentas creadas desde el mismo dispositivo, sin almacenar huellas
 * reutilizables fuera de Convivo.
 */
import { sql } from "../db.js";
import { env, verifySecrets } from "../env.js";
import type { Ctx } from "../http.js";
import { isMailConfigured, sendMail } from "../mail.js";
import { audit } from "./audit.js";
import { hmac } from "./crypto.js";

const DEVICE_ID_MAX = 100;
const LABEL_MAX = 120;

// Navegador y sistema a partir del user-agent: "Chrome … Windows" → "Chrome · Windows"; un UA vacío no casa.
// https://regex101.com/?flavor=javascript&regex=(Edg%7CChrome%7CFirefox%7CSafari)&testString=Mozilla%2F5.0%20(Windows%20NT%2010.0)%20Chrome%2F120
const BROWSER = /(Edg|Chrome|Firefox|Safari)/;
// Sistema operativo en el user-agent: "iPhone", "Android", "Windows", "Mac OS X", "Linux".
// https://regex101.com/?flavor=javascript&regex=(iPhone%7CiPad%7CAndroid%7CWindows%7CMac%20OS%20X%7CLinux)&testString=Mozilla%2F5.0%20(iPhone%3B%20CPU%20iPhone%20OS%2017_0)
const OS = /(iPhone|iPad|Android|Windows|Mac OS X|Linux)/;

export function deviceLabel(ua: string): string {
  const browser = BROWSER.exec(ua)?.[1]?.replace("Edg", "Edge") ?? "Navegador";
  const os = OS.exec(ua)?.[1]?.replace("Mac OS X", "Mac") ?? "dispositivo";
  return `${browser} · ${os}`.slice(0, LABEL_MAX);
}

/** HMAC del identificador con cada secreto válido (el actual primero). */
function deviceHashes(c: Ctx): string[] {
  const raw = c.req.header("x-device-id")?.slice(0, DEVICE_ID_MAX);
  return raw ? verifySecrets().map((k) => hmac(k, `device:${raw}`)) : [];
}

/** Registra el dispositivo y avisa por correo si es nuevo y la cuenta ya tenía otros. */
export async function rememberDevice(c: Ctx, userId: string): Promise<void> {
  const [hash, ...older] = deviceHashes(c);
  if (!hash) return;
  const label = deviceLabel(c.get("userAgent"));
  const [known] = await sql()<{ n: number; seen: boolean }[]>`
    select count(*)::int as n, bool_or(device_hash = any(${[hash, ...older]})) as seen from app.user_devices where user_id = ${userId}`;
  // Tras una rotación, migra el hash antiguo al nuevo para no avisar en falso.
  if (older.length > 0) {
    await sql()`delete from app.user_devices where user_id = ${userId} and device_hash = any(${older})`;
  }
  await sql()`
    insert into app.user_devices (user_id, device_hash, label) values (${userId}, ${hash}, ${label})
    on conflict (user_id, device_hash) do update set last_seen = now(), label = excluded.label`;
  if (!known || known.seen || known.n === 0) return;

  await audit("login", { userId, ip: c.get("ip"), userAgent: c.get("userAgent"), meta: { newDevice: true, label } });
  const [user] = await sql()<{ email: string }[]>`select email::text as email from app.users where id = ${userId}`;
  if (!user || !isMailConfigured()) return;
  const origin = env().APP_ORIGIN ?? new URL(c.req.url).origin;
  await sendMail({
    to: user.email,
    subject: "Nuevo inicio de sesión en tu cuenta de Convivo",
    text: `Hemos detectado un inicio de sesión desde un dispositivo nuevo:\n\n${label}\nIP aproximada: ${c.get("ip")}\nFecha: ${new Date().toLocaleString("es-ES", { timeZone: "Europe/Madrid" })}\n\nSi has sido tú, no tienes que hacer nada.\nSi no has sido tú, cambia tu contraseña y cierra las demás sesiones desde Ajustes → Seguridad:\n${origin}/app/settings`,
  }).catch(() => undefined);
}
