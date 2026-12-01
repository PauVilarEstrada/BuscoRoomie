/**
 * Limitador de peticiones con ventana fija, persistido en Postgres
 * (funciona igual en varias instancias serverless, sin Redis).
 */
import { sql } from "../db.js";
import { fail, HTTP } from "../http.js";

export interface Limit {
  /** Peticiones permitidas por ventana. */
  max: number;
  /** Duración de la ventana en segundos. */
  windowSecs: number;
}

const MINUTE = 60;
const HOUR = 3600;

/* eslint-disable ts-patterns/no-magic-numbers -- tabla de límites: cada clave nombra su cuota */
export const LIMITS = {
  login: { max: 10, windowSecs: 15 * MINUTE },
  loginIp: { max: 50, windowSecs: 15 * MINUTE },
  register: { max: 5, windowSecs: HOUR },
  passwordReset: { max: 5, windowSecs: HOUR },
  mfa: { max: 10, windowSecs: 15 * MINUTE },
  message: { max: 60, windowSecs: MINUTE },
  upload: { max: 40, windowSecs: 10 * MINUTE },
  report: { max: 20, windowSecs: HOUR },
  write: { max: 120, windowSecs: MINUTE },
} satisfies Record<string, Limit>;
/* eslint-enable ts-patterns/no-magic-numbers */

/** Cuenta un intento y devuelve cuántos lleva en la ventana actual. */
export async function hit(key: string, limit: Limit): Promise<number> {
  const [row] = await sql()<{ hits: number }[]>`select app.hit_rate_limit(${key}, ${limit.windowSecs}) as hits`;
  return row?.hits ?? 0;
}

/** Lanza 429 si se supera el límite. */
export async function enforce(key: string, limit: Limit): Promise<void> {
  const hits = await hit(key, limit);
  if (hits > limit.max) {
    fail(HTTP.tooMany, "rate_limited", "Demasiados intentos. Espera un poco y vuelve a probar.");
  }
}

export async function reset(key: string): Promise<void> {
  await sql()`delete from app.rate_limits where key = ${key}`;
}
