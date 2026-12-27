/** Uso: npm run db:migrate   (lee DATABASE_URL de .env) */
import { closeDb } from "../server/db.js";
import { migrate } from "./lib/migrate.js";

try {
  await migrate();
} finally {
  await closeDb();
}
