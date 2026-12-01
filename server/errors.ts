/**
 * Monitorización de errores propia: agrupa por huella (mensaje + primera
 * línea de la pila) y cuenta repeticiones. Sin servicios externos.
 */
import { createHash } from "node:crypto";
import { sql } from "./db.js";

const MAX_MESSAGE = 500;
const MAX_STACK = 4000;
const MAX_URL = 500;
const MAX_UA = 300;
const STACK_FRAME_LINE = 1;

export interface ErrorReport {
  source: "client" | "server" | "csp";
  message: string;
  stack?: string | null;
  url?: string | null;
  userAgent?: string | null;
  userId?: string | null;
}

function fingerprint(r: ErrorReport): string {
  const frame = (r.stack ?? "").split("\n")[STACK_FRAME_LINE]?.trim() ?? "";
  return createHash("sha256").update(`${r.source}|${r.message}|${frame}`).digest("hex");
}

/** Registra un error; nunca lanza (no debe empeorar el fallo original). */
export async function recordError(r: ErrorReport): Promise<void> {
  try {
    await sql()`
      insert into app.error_events (fingerprint, source, message, stack, url, user_agent, last_user_id)
      values (${fingerprint(r)}, ${r.source}, ${r.message.slice(0, MAX_MESSAGE)}, ${r.stack?.slice(0, MAX_STACK) ?? null},
              ${r.url?.slice(0, MAX_URL) ?? null}, ${r.userAgent?.slice(0, MAX_UA) ?? null}, ${r.userId ?? null})
      on conflict (fingerprint) do update set
        occurrences = app.error_events.occurrences + 1,
        last_seen = now(),
        resolved_at = null,
        url = excluded.url,
        user_agent = excluded.user_agent,
        last_user_id = excluded.last_user_id
    `;
  } catch {
    /* el registro de errores nunca rompe la petición */
  }
}
