/**
 * Producto: lista de espera por ciudad, destino habitual (privado) y
 * programa de embajadores con revisión del administrador.
 */
/* eslint-disable ts-patterns/no-magic-numbers -- datos de prueba y códigos HTTP esperados */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { closeDb, sql } from "../server/db.js";
import { Client, registerUser, uniqueEmail } from "./helpers.js";

const OK = 200;
const CONFLICT = 409;
const base = { last_name: null, birth_date: "1999-01-20", gender: "mujer", occupation: "estudiante", bio: "Erasmus en camino." };
const seekerData = {
  budget_max: 500, zones: ["Centro"], move_in_date: "2027-09-01", stay_length: "de_3_a_6m", accepts_pets: false,
  private_bathroom: false, furnished: true, gender_pref: "indiferente", tidiness: 4, social_life: 4, schedule: 3, smoker: false,
};

async function signup(c: Client, name: string, location: string) {
  await registerUser(c, uniqueEmail(name));
  const res = await c.put<{ waitlisted: boolean }>("/api/profile/base", { ...base, name, location });
  expect((await c.put("/api/profile/role", { role: "room_seeker", data: seekerData })).status).toBe(OK);
  return { id: (await c.get<{ user: { id: string } }>("/api/auth/me")).json.user.id, waitlisted: res.json.waitlisted };
}

describe("producto", () => {
  const user = new Client();
  const admin = new Client();
  let userId = "";

  beforeAll(async () => {
    const u = await signup(user, "Irene", "Zaragoza");
    userId = u.id;
    expect(u.waitlisted).toBe(true);
    const a = await signup(admin, "Admin", "Madrid");
    await sql()`update public.profiles set is_admin = true where id = ${a.id}`;
    await sql()`update app.users set mfa_enabled_at = now() where id = ${a.id}`;
  });

  afterAll(async () => {
    await closeDb();
  });

  it("apunta en la lista de espera a quien vive fuera de las ciudades abiertas y avisa al abrir", async () => {
    const list = await admin.get<{ cities: { city_key: string; waiting: number }[] }>("/api/admin/waitlist");
    expect(list.json.cities.find((c) => c.city_key === "zaragoza")?.waiting).toBeGreaterThanOrEqual(1);
    const sent = await admin.post<{ sent: number }>("/api/admin/waitlist/notify", { city_key: "zaragoza" });
    expect(sent.json.sent).toBeGreaterThanOrEqual(1);
    const [n] = await sql()`select 1 from public.notifications where user_id = ${userId} and type = 'waitlist_open'`;
    expect(n).toBeDefined();
    expect((await user.get("/api/admin/waitlist")).status).toBe(403);
  });

  it("sale de la lista de espera al mudarse a una ciudad abierta", async () => {
    const res = await user.put<{ waitlisted: boolean }>("/api/profile/base", { ...base, name: "Irene", location: "Gràcia, Barcelona" });
    expect(res.json.waitlisted).toBe(false);
    const [row] = await sql()`select 1 from app.waitlist where user_id = ${userId}`;
    expect(row).toBeUndefined();
  });

  it("guarda el destino habitual solo para el propio usuario", async () => {
    expect((await user.put("/api/profile/commute", { label: "UPF · Ciutadella", lat: 41.3906, lng: 2.191 })).status).toBe(OK);
    const me = await user.get<{ profile: { commute_label: string } }>("/api/profile/me");
    expect(me.json.profile.commute_label).toBe("UPF · Ciutadella");
    const other = await admin.get<{ profile: Record<string, unknown> }>(`/api/profiles/${userId}`);
    expect(other.json.profile).not.toHaveProperty("commute_lat");
  });

  it("gestiona la solicitud de embajador con aprobación, Boosts e insignia", async () => {
    expect((await user.post("/api/ambassadors", { university: "UPF · Ciutadella", motivation: "Conozco a mucha gente" })).status).toBe(OK);
    expect((await user.post("/api/ambassadors", { university: "UPF" })).status).toBe(CONFLICT);
    const [{ bonus_boosts: before }] = await sql()<{ bonus_boosts: number }[]>`select bonus_boosts from public.profiles where id = ${userId}`;
    expect((await admin.post(`/api/admin/ambassadors/${userId}`, { approve: true })).status).toBe(OK);
    const state = await user.get<{ application: { status: string } }>("/api/ambassadors/me");
    expect(state.json.application.status).toBe("approved");
    const [{ bonus_boosts: after }] = await sql()<{ bonus_boosts: number }[]>`select bonus_boosts from public.profiles where id = ${userId}`;
    expect(after - before).toBe(5);
    const card = await admin.get<{ profile: { ambassador: boolean } }>(`/api/profiles/${userId}`);
    expect(card.json.profile.ambassador).toBe(true);
  });

  it("mide la latencia por endpoint agrupada por patrón de ruta", async () => {
    const res = await admin.get<{ routes: { route: string; count: number; p95_lt_ms: number | null }[] }>("/api/admin/latency?hours=1");
    expect(res.status).toBe(OK);
    const me = res.json.routes.find((r) => r.route === "GET /api/ambassadors/me");
    expect(me?.count).toBeGreaterThanOrEqual(1);
    expect(res.json.routes.some((r) => r.route.includes(":id"))).toBe(true);
    expect((await user.get("/api/admin/latency")).status).toBe(403);
  });
});
