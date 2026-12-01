/** Registro de auditoría de eventos de seguridad (login, cambios de contraseña…). */
import { sql } from "../db.js";

export type AuditEvent =
  | "register"
  | "login"
  | "login_failed"
  | "login_locked"
  | "logout"
  | "password_changed"
  | "password_reset_requested"
  | "password_reset"
  | "email_verified"
  | "mfa_enabled"
  | "mfa_disabled"
  | "mfa_recovery_used"
  | "session_revoked"
  | "account_deleted"
  | "admin_action";

export async function audit(
  event: AuditEvent,
  ctx: { userId?: string | null; ip?: string; userAgent?: string; meta?: Record<string, unknown> },
): Promise<void> {
  await sql()`
    insert into app.audit_log (user_id, event, ip, user_agent, meta)
    values (${ctx.userId ?? null}, ${event}, ${ctx.ip ?? null}, ${ctx.userAgent ?? null}, ${sql().json((ctx.meta ?? {}) as never)})
  `.catch(() => undefined);
}
