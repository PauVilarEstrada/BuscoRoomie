/**
 * Utilidades HTTP comunes: tipos del contexto, errores con código y
 * validación de cuerpos con zod.
 */
import type { Context } from "hono";
import type { ContentfulStatusCode } from "hono/utils/http-status";
import { z } from "zod";

export interface SessionUser {
  id: string;
  email: string;
  sessionId: string;
  emailConfirmed: boolean;
  mfaEnabled: boolean;
  mustChangePassword: boolean;
  signalKey: string;
  isAdmin: boolean;
  mfaSetupRequired: boolean;
}

export interface AppEnv {
  Variables: {
    user: SessionUser | null;
    ip: string;
    userAgent: string;
  };
}

export type Ctx = Context<AppEnv>;

/* eslint-disable ts-patterns/no-magic-numbers -- tabla de códigos HTTP: cada clave nombra su valor */
export const HTTP = {
  badRequest: 400,
  unauthorized: 401,
  forbidden: 403,
  notFound: 404,
  conflict: 409,
  payloadTooLarge: 413,
  unsupported: 415,
  tooMany: 429,
  server: 500,
  unavailable: 503,
} as const;
/* eslint-enable ts-patterns/no-magic-numbers */

/** Error controlado: su mensaje se devuelve al cliente tal cual. */
export class AppError extends Error {
  constructor(
    readonly status: ContentfulStatusCode,
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

export const fail = (status: ContentfulStatusCode, code: string, message: string): never => {
  throw new AppError(status, code, message);
};

export function requireUser(c: Ctx): SessionUser {
  const user = c.get("user");
  if (!user) return fail(HTTP.unauthorized, "unauthenticated", "Inicia sesión para continuar.");
  return user;
}

export async function body<T extends z.ZodTypeAny>(c: Ctx, schema: T): Promise<z.infer<T>> {
  const raw: unknown = await c.req.json().catch(() => null);
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    return fail(HTTP.badRequest, "invalid_body", first ? `${first.path.join(".")}: ${first.message}` : "Datos no válidos.");
  }
  return parsed.data;
}

export function query<T extends z.ZodTypeAny>(c: Ctx, schema: T): z.infer<T> {
  const parsed = schema.safeParse(c.req.query());
  if (!parsed.success) return fail(HTTP.badRequest, "invalid_query", "Parámetros no válidos.");
  return parsed.data;
}

export const uuid = z.string().uuid();
