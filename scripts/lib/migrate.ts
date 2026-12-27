/**
 * Aplica las migraciones de db/migrations en orden, una sola vez cada una.
 * Admite ejecuciones simultáneas (dos despliegues a la vez): un candado de
 * Postgres serializa cada paso.
 */
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { sql, type Tx } from "../../server/db.js";
import { ensureBuckets } from "../../server/storage.js";

const DIR = join(process.cwd(), "db", "migrations");

/** Transacción con el candado de migraciones; se libera al terminar. */
const locked = (fn: (tx: Tx) => Promise<void>) =>
  sql().begin(async (tx) => {
    await tx`select pg_advisory_xact_lock(hashtext('convivo:migrate'))`;
    await fn(tx);
  });

const applyOne = (file: string) =>
  locked(async (tx) => {
    const [done] = await tx`select 1 from app.schema_migrations where name = ${file}`;
    if (done) return;
    await tx.unsafe(await readFile(join(DIR, file), "utf8"));
    await tx`insert into app.schema_migrations (name) values (${file})`;
    console.info(`✔ ${file}`);
  });

export async function migrate(): Promise<void> {
  await locked(async (tx) => {
    await tx`create schema if not exists app`;
    await tx`create table if not exists app.schema_migrations (name text primary key, applied_at timestamptz not null default now())`;
  });
  const files = (await readdir(DIR)).filter((f) => f.endsWith(".sql")).sort();
  // Secuencial a propósito: cada migración depende de las anteriores.
  await files.reduce<Promise<unknown>>(async (prev, file) => {
    await prev;
    return applyOne(file);
  }, Promise.resolve());
  await ensureBuckets();
  console.info("Base de datos al día.");
}
