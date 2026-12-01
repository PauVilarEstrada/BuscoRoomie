/**
 * Acceso a Postgres.
 *
 * Dos modos de consulta:
 *  · sql  → como el rol de conexión (solo para auth, admin interno y crons).
 *  · asUser(uid, fn) → dentro de una transacción con SET ROLE app_user y
 *    app.user_id = uid. Así las políticas RLS y toda la lógica SQL (límites,
 *    bloqueos, permisos) se aplican igual que antes: la API no puede saltárselas
 *    aunque tenga un bug.
 */
import postgres from "postgres";
import { env } from "./env.js";

type Sql = postgres.Sql;
export type Tx = postgres.TransactionSql;

const POOL_LOCAL = 10;
const POOL_SERVERLESS = 3;
const IDLE_TIMEOUT_S = 20;
const CONNECT_TIMEOUT_S = 10;
const SHUTDOWN_TIMEOUT_S = 5;

// Detecta una base de datos local: acepta "postgres://u@localhost:5432/db" o "postgres://u@/db?host=/tmp"; rechaza "postgres://u@db.abc.supabase.co/db".
// https://regex101.com/?flavor=javascript&regex=localhost%7C127%5C.0%5C.0%5C.1%7C%5C%2Ftmp&testString=postgres%3A%2F%2Fu%40localhost%3A5432%2Fdb%0Apostgres%3A%2F%2Fu%40db.abc.supabase.co%2Fdb
const LOCAL_DB = /localhost|127\.0\.0\.1|\/tmp/;

let client: Sql | null = null;

export function sql(): Sql {
  if (client) return client;
  const url = env().DATABASE_URL;
  const local = LOCAL_DB.test(url);
  client = postgres(url, {
    // El pooler de Supabase en modo transacción no admite sentencias preparadas.
    prepare: false,
    max: local ? POOL_LOCAL : POOL_SERVERLESS,
    idle_timeout: IDLE_TIMEOUT_S,
    connect_timeout: CONNECT_TIMEOUT_S,
    ssl: local ? false : "require",
    onnotice: () => {},
    transform: { undefined: null },
  });
  return client;
}

export async function asUser<T>(uid: string, fn: (tx: Tx) => Promise<T>): Promise<T> {
  return sql().begin(async (tx) => {
    await tx`select set_config('app.user_id', ${uid}, true)`;
    await tx`set local role app_user`;
    return fn(tx);
  }) as Promise<T>;
}

export async function closeDb() {
  if (client) await client.end({ timeout: SHUTDOWN_TIMEOUT_S });
  client = null;
}
