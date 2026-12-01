/**
 * Crea (o actualiza) una cuenta de administrador.
 *
 * Uso:  ADMIN_EMAIL=... ADMIN_PASSWORD=... npm run db:seed-admin
 *
 * Las credenciales NUNCA se guardan en el repositorio: se pasan por variables
 * de entorno. La contraseña queda marcada como temporal y la app obliga a
 * cambiarla en el primer inicio de sesión.
 */
import { closeDb, sql } from "../server/db.js";
import { hashPassword } from "../server/security/crypto.js";

const MIN_TEMP_PASSWORD = 8;

async function main() {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD ?? "";
  if (!email || password.length < MIN_TEMP_PASSWORD) {
    throw new Error(`Define ADMIN_EMAIL y ADMIN_PASSWORD (mínimo ${MIN_TEMP_PASSWORD} caracteres).`);
  }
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

try {
  await main();
} finally {
  await closeDb();
}
