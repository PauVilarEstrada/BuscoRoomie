/**
 * Configuración del servidor, validada al arrancar. Ningún secreto llega al
 * navegador: el frontend solo conoce /api y, opcionalmente, la URL pública de
 * Supabase Realtime (que no da acceso a datos, solo a señales).
 */
import { z } from "zod";

const MIN_SECRET_LENGTH = 32;

const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  /** Cadena de conexión Postgres (Supabase: pooler en modo transacción, puerto 6543). */
  DATABASE_URL: z.string().min(1),
  /** Secreto para firmar retos (captcha de prueba de trabajo, MFA). ≥ 32 caracteres. */
  APP_SECRET: z.string().min(MIN_SECRET_LENGTH),
  /** Secreto anterior durante una rotación: se acepta al verificar, nunca se usa para firmar. */
  APP_SECRET_PREVIOUS: z.string().min(MIN_SECRET_LENGTH).optional(),
  /** Origen público de la web (https://tudominio.com). Se usa para CSRF y enlaces. */
  APP_ORIGIN: z.string().url().optional(),
  /** Supabase: solo para Storage (ficheros) y Realtime (señales). Opcional en local. */
  SUPABASE_URL: z.string().url().optional(),
  SUPABASE_SERVICE_ROLE_KEY: z.string().optional(),
  /** Clave pública (anon/publishable): el navegador la usa solo para escuchar señales de Realtime. */
  SUPABASE_ANON_KEY: z.string().optional(),
  /** SMTP opcional (smtps://usuario:clave@host:465). Sin él, los correos se registran en el log. */
  SMTP_URL: z.string().optional(),
  MAIL_FROM: z.string().optional(),
  /** Web Push (claves VAPID propias: npx web-push generate-vapid-keys). */
  VAPID_PUBLIC_KEY: z.string().optional(),
  VAPID_PRIVATE_KEY: z.string().optional(),
  VAPID_SUBJECT: z.string().optional(),
  /** Videollamadas WebRTC: servidores STUN (coma) y TURN opcional para redes restrictivas. */
  STUN_URLS: z.string().default("stun:stun.l.google.com:19302"),
  TURN_URL: z.string().optional(),
  TURN_USERNAME: z.string().optional(),
  TURN_CREDENTIAL: z.string().optional(),
  /** Protege los endpoints de cron de Vercel. */
  CRON_SECRET: z.string().optional(),
  /** Directorio de ficheros cuando no hay Supabase Storage (desarrollo). */
  LOCAL_STORAGE_DIR: z.string().default(".data/uploads"),
});

export type Env = z.infer<typeof schema>;

let cached: Env | null = null;

export function env(): Env {
  if (cached) return cached;
  // Una variable definida pero vacía (como en .env.example) equivale a no definida.
  const parsed = schema.safeParse(Object.fromEntries(Object.entries(process.env).filter(([, v]) => v !== "")));
  if (!parsed.success) {
    const fields = parsed.error.issues.map((i) => i.path.join(".")).join(", ");
    throw new Error(`Configuración del servidor inválida: ${fields}`);
  }
  cached = parsed.data;
  return cached;
}

export const isProd = () => env().NODE_ENV === "production";

/** Secretos válidos para verificar firmas (el actual primero). */
export const verifySecrets = (): string[] => [env().APP_SECRET, env().APP_SECRET_PREVIOUS].filter((x): x is string => Boolean(x));

