/**
 * Alta de administradores. Las credenciales llegan por variables de entorno y
 * la contraseña queda como temporal: la app obliga a cambiarla al entrar.
 */
import { sql } from "../../server/db.js";
import { hashPassword } from "../../server/security/crypto.js";

const MIN_TEMP_PASSWORD = 8;

export interface Credentials {
  email: string;
  password: string;
}

/** Lee y valida ADMIN_EMAIL y ADMIN_PASSWORD. */
export function adminCredentials(vars: NodeJS.ProcessEnv): Credentials {
  const email = vars.ADMIN_EMAIL?.trim().toLowerCase();
  const password = vars.ADMIN_PASSWORD ?? "";
  if (!email || password.length < MIN_TEMP_PASSWORD) {
    throw new Error(`Define ADMIN_EMAIL y ADMIN_PASSWORD (mínimo ${MIN_TEMP_PASSWORD} caracteres).`);
  }
  return { email, password };
}

/** Crea la cuenta o, si ya existe, le pone esta contraseña y la hace admin. */
export async function upsertAdmin({ email, password }: Credentials): Promise<void> {
  const hash = await hashPassword(password);
  const [user] = await sql()<{ id: string }[]>`
    insert into app.users (email, password_hash, email_confirmed_at, must_change_password)
    values (${email}, ${hash}, now(), true)
    on conflict (email) do update set password_hash = excluded.password_hash, must_change_password = true,
      failed_logins = 0, locked_until = null
    returning id`;
  if (!user) throw new Error("No se pudo crear el usuario.");
  // Fila mínima en profiles para que las funciones de admin lo reconozcan.
  await sql()`
    insert into public.profiles (id, name, birth_date, location, gender, occupation, is_admin, is_root_admin)
    values (${user.id}, 'Admin', '1990-01-01', 'España', 'prefiero_no_decirlo', 'trabajo_presencial', true, true)
    on conflict (id) do update set is_admin = true, is_root_admin = true, is_banned = false`;
  console.info(`Administrador listo: ${email} (deberá cambiar la contraseña al entrar).`);
}

/**
 * Para el despliegue automático: solo actúa si no hay ningún administrador.
 * Nunca cambia una cuenta existente, porque quien la registró podría no ser el
 * propietario; ese caso se resuelve a mano con `npm run db:seed-admin`.
 */
export async function createFirstAdmin(credentials: Credentials): Promise<void> {
  const [admin] = await sql()`select 1 from public.profiles where is_root_admin limit 1`;
  if (admin) {
    console.info("Ya hay administrador: no se cambia nada.");
    return;
  }
  const [taken] = await sql()`
    select 1 from app.users u where u.email = ${credentials.email}
      and not exists (select 1 from public.profiles p where p.id = u.id and p.is_root_admin)`;
  if (taken) {
    console.warn(`Ya existe una cuenta con ${credentials.email} y no se toca. Usa npm run db:seed-admin.`);
    return;
  }
  await upsertAdmin(credentials);
}
