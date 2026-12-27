/**
 * Se ejecuta al final del build en Vercel: crea o actualiza las tablas y, si
 * todavía no hay ninguno, el primer administrador. Solo en producción, para que
 * una rama en Preview no pueda cambiar la base de datos.
 */
import { closeDb, sql } from "../server/db.js";
import { adminCredentials, createFirstAdmin } from "./lib/admin.js";
import { migrate } from "./lib/migrate.js";

async function main() {
  const wantsAdmin = Boolean(process.env.ADMIN_EMAIL || process.env.ADMIN_PASSWORD);
  // Se valida antes de migrar para fallar pronto.
  const credentials = wantsAdmin ? adminCredentials(process.env) : null;
  await migrate();
  if (!credentials) return;
  // El candado evita que dos despliegues simultáneos lo creen a la vez.
  await sql().begin(async (tx) => {
    await tx`select pg_advisory_xact_lock(hashtext('convivo:first-admin'))`;
    await createFirstAdmin(credentials);
  });
}

if (process.env.VERCEL_ENV === "production") {
  try {
    await main();
  } finally {
    await closeDb();
  }
} else {
  console.info(`Base de datos sin cambios: solo se prepara en producción (VERCEL_ENV=${process.env.VERCEL_ENV ?? "sin definir"}).`);
}
