/**
 * Aplica las migraciones de db/migrations en orden, una sola vez cada una.
 * Uso: npm run db:migrate   (lee DATABASE_URL de .env)
 */
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { closeDb, sql } from "../server/db.js";
import { ensureBuckets } from "../server/storage.js";

const DIR = join(process.cwd(), "db", "migrations");

async function applyOne(file: string, applied: ReadonlySet<string>) {
  if (applied.has(file)) return;
  const text = await readFile(join(DIR, file), "utf8");
  await sql().begin(async (tx) => {
    await tx.unsafe(text);
    await tx`insert into app.schema_migrations (name) values (${file})`;
  });
  console.info(`✔ ${file}`);
}

async function main() {
  await sql()`create schema if not exists app`;
  await sql()`create table if not exists app.schema_migrations (name text primary key, applied_at timestamptz not null default now())`;
  const done = await sql()<{ name: string }[]>`select name from app.schema_migrations`;
  const applied = new Set(done.map((r) => r.name));
  const files = (await readdir(DIR)).filter((f) => f.endsWith(".sql")).sort();
  // Secuencial a propósito: cada migración depende de las anteriores.
  await files.reduce<Promise<void>>(async (prev, file) => {
    await prev;
    await applyOne(file, applied);
  }, Promise.resolve());
  await ensureBuckets();
  console.info("Base de datos al día.");
}

try {
  await main();
} finally {
  await closeDb();
}
