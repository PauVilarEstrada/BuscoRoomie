/**
 * Barrido de todas las funciones SQL expuestas por /api/rpc: ninguna debe
 * responder 500 (error interno) ni con argumentos vacíos. Detecta funciones
 * rotas por dependencias del esquema antes de llegar a producción.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { closeDb, sql } from "../server/db.js";
import { hashPassword } from "../server/security/crypto.js";
import { ADMIN_RPCS, USER_RPCS } from "../server/routes/rpc.js";
import { Client, registerUser, uniqueEmail } from "./helpers.js";

const SERVER_ERROR = 500;
const ADMIN_PASSWORD = "admin-de-pruebas-123";

describe("funciones SQL expuestas", () => {
  const user = new Client();
  const admin = new Client();

  beforeAll(async () => {
    await registerUser(user, uniqueEmail("rpc"));
    await user.put("/api/profile/base", {
      name: "Prueba", last_name: null, birth_date: "1995-05-05", location: "Madrid",
      gender: "prefiero_no_decirlo", occupation: "teletrabajo", bio: "",
    });
    await user.put("/api/profile/role", {
      role: "room_seeker",
      data: { budget_max: 500, move_in_date: "2027-02-01", stay_length: "larga", tidiness: 3, social_life: 3, schedule: 3 },
    });
    const email = uniqueEmail("admin");
    const [row] = await sql()<{ id: string }[]>`
      insert into app.users (email, password_hash, mfa_secret, mfa_enabled_at) values (${email}, ${await hashPassword(ADMIN_PASSWORD)}, 'JBSWY3DPEHPK3PXP', now()) returning id`;
    await sql()`
      insert into public.profiles (id, name, birth_date, location, gender, occupation, is_admin)
      values (${row?.id ?? ""}, 'Admin', '1990-01-01', 'España', 'prefiero_no_decirlo', 'teletrabajo', true)`;
    await admin.post("/api/auth/login", { email, password: ADMIN_PASSWORD });
  });

  afterAll(async () => {
    await closeDb();
  });

  it.each([...USER_RPCS])("usuario → %s no falla con error interno", async (fn) => {
    const res = await user.post(`/api/rpc/${fn}`, { args: {} });
    expect(res.status, JSON.stringify(res.json)).not.toBe(SERVER_ERROR);
  });

  it.each([...ADMIN_RPCS])("admin → %s no falla con error interno", async (fn) => {
    const res = await admin.post(`/api/rpc/${fn}`, { args: {} });
    expect(res.status, JSON.stringify(res.json)).not.toBe(SERVER_ERROR);
  });
});
