/**
 * Crea (o recupera) una cuenta de administrador.
 *
 * Uso:  ADMIN_EMAIL=... ADMIN_PASSWORD=... npm run db:seed-admin
 *
 * Las credenciales NUNCA se guardan en el repositorio. A diferencia del
 * despliegue automático, esto sí cambia la contraseña de una cuenta existente.
 */
import { closeDb } from "../server/db.js";
import { adminCredentials, upsertAdmin } from "./lib/admin.js";

try {
  await upsertAdmin(adminCredentials(process.env));
} finally {
  await closeDb();
}
