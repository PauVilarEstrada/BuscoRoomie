/**
 * El despliegue en Vercel crea las tablas y el primer administrador. Se prueba
 * con una base de datos vacía que imita los permisos por defecto de Supabase.
 */
import { execFile } from "node:child_process";
import { randomBytes } from "node:crypto";
import { join } from "node:path";
import { promisify } from "node:util";
import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const run = promisify(execFile);
const SETUP_TIMEOUT_MS = 120_000;
const DB_SUFFIX_BYTES = 6;
const SECRET_LENGTH = 40;
const ADMIN = { email: "primer-admin@deploy.test", password: "temporal-de-prueba" };

const base = new URL(process.env.DATABASE_URL ?? "");
const name = `deploy_${randomBytes(DB_SUFFIX_BYTES).toString("hex")}`;
const target = new URL(base);
target.pathname = `/${name}`;

const connect = (url: URL) => postgres(url.toString(), { onnotice: () => {}, max: 1 });
let server: postgres.Sql;
let db: postgres.Sql;

function setup(extra: Record<string, string>) {
  return run(join("node_modules", ".bin", "tsx"), ["scripts/deploy-setup.ts"], {
    env: {
      PATH: process.env.PATH,
      DATABASE_URL: target.toString(),
      APP_SECRET: "s".repeat(SECRET_LENGTH),
      VERCEL_ENV: "production",
      ADMIN_EMAIL: ADMIN.email,
      ADMIN_PASSWORD: ADMIN.password,
      ...extra,
    },
  });
}

const tableCount = async () => {
  const [row] = await db`select count(*)::int as n from pg_tables where schemaname = 'public'`;
  return row?.n as number;
};

const admins = () => db`
  select u.email, u.password_hash, u.must_change_password from app.users u
    join public.profiles p on p.id = u.id where p.is_root_admin`;

beforeAll(async () => {
  server = connect(base);
  await server.unsafe(`create database ${name}`);
  db = connect(target);
  await db.unsafe(`
    do $$ begin
      if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin; end if;
      if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
    end $$;
    grant usage on schema public to anon, authenticated;
    alter default privileges in schema public grant all on tables to anon, authenticated;
    alter default privileges in schema public grant all on functions to anon, authenticated;
    alter default privileges in schema public grant all on sequences to anon, authenticated;
  `);
});

afterAll(async () => {
  await db.end();
  await server.unsafe(`drop database ${name} with (force)`);
  await server.end();
});

describe("preparación de la base de datos al desplegar", () => {
  it("no toca nada fuera de producción", async () => {
    await setup({ VERCEL_ENV: "preview" });
    expect(await tableCount()).toBe(0);
  }, SETUP_TIMEOUT_MS);

  it("crea tablas y un único admin, aunque coincidan dos despliegues", async () => {
    await Promise.all([setup({}), setup({})]);
    expect(await tableCount()).toBeGreaterThan(0);
    const rows = await admins();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ email: ADMIN.email, must_change_password: true });
  }, SETUP_TIMEOUT_MS);

  it("no vuelve a fijar la contraseña en despliegues posteriores", async () => {
    await db`update app.users set password_hash = 'cambiada', must_change_password = false where email = ${ADMIN.email}`;
    await setup({ ADMIN_EMAIL: "otro@deploy.test" });
    await setup({});
    const rows = await admins();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ password_hash: "cambiada", must_change_password: false });
  }, SETUP_TIMEOUT_MS);

  it("no asciende una cuenta que ya existía con ese correo", async () => {
    await db`delete from app.users`;
    await db`insert into app.users (email, password_hash) values (${ADMIN.email}, 'de-otra-persona')`;
    await setup({});
    expect(await admins()).toHaveLength(0);
  }, SETUP_TIMEOUT_MS);

  it("falla si la contraseña temporal es demasiado corta", async () => {
    await expect(setup({ ADMIN_PASSWORD: "corta" })).rejects.toThrow("ADMIN_PASSWORD");
  }, SETUP_TIMEOUT_MS);

  it("la clave pública no puede leer, escribir ni ejecutar nada", async () => {
    const reachable = await db`
      select c.relname as object from pg_class c join pg_namespace n on n.oid = c.relnamespace
       cross join (values ('anon'), ('authenticated')) r(role)
       where n.nspname = 'public' and c.relkind in ('r', 'v', 'm', 'p')
         and has_table_privilege(r.role, c.oid, 'select,insert,update,delete')
      union
      select p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
       cross join (values ('anon'), ('authenticated')) r(role)
       where n.nspname = 'public' and has_function_privilege(r.role, p.oid, 'execute')`;
    expect(reachable.map((r) => r.object)).toEqual([]);
  });
});
