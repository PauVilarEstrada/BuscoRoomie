/**
 * Calidad de anuncios: visibilidad (pausa y anuncios ocultos), caducidad
 * por falta de confirmación, respuestas rápidas y precio por zona.
 */
/* eslint-disable ts-patterns/no-magic-numbers -- datos de prueba y códigos HTTP esperados */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../server/app.js";
import { closeDb, sql } from "../server/db.js";
import { Client, registerUser, uniqueEmail } from "./helpers.js";

const OK = 200;
const BAD = 400;
const base = { last_name: null, birth_date: "1997-03-02", gender: "mujer", occupation: "estudiante", bio: "Tranquila y ordenada." };
const seekerData = {
  budget_max: 700, zones: ["Sants, Barcelona"], move_in_date: "2027-03-01", stay_length: "larga", accepts_pets: false,
  private_bathroom: false, furnished: true, gender_pref: "indiferente", tidiness: 4, social_life: 3, schedule: 3, smoker: false,
};
const providerData = {
  flat_location: "Sants, Barcelona", lat: 41.375, lng: 2.135, price: 480, total_people: 3, tidiness: 4, social_life: 3,
  schedule: 3, age_min: 18, age_max: 45, accepts_pets: false, accepts_smokers: false, gender_pref: "indiferente",
};

async function onboard(c: Client, name: string, role: string, data: Record<string, unknown>) {
  await registerUser(c, uniqueEmail(name));
  expect((await c.put("/api/profile/base", { ...base, name, location: "Barcelona" })).status).toBe(OK);
  expect((await c.put("/api/profile/role", { role, data })).status).toBe(OK);
  return (await c.get<{ user: { id: string } }>("/api/auth/me")).json.user.id;
}

const deckIds = async (c: Client) =>
  (await c.get<{ candidates: { id: string }[] }>("/api/candidates")).json.candidates.map((x) => x.id);

const runCron = () => createApp().request("http://localhost/api/cron/daily", { headers: { authorization: "Bearer test-cron-secret" } });

describe("calidad de anuncios", () => {
  const seeker = new Client();
  const provider = new Client();
  let providerId = "";

  beforeAll(async () => {
    await onboard(seeker, "Nora", "room_seeker", seekerData);
    providerId = await onboard(provider, "Pol", "room_provider", providerData);
  });

  afterAll(async () => {
    await closeDb();
  });

  it("un perfil en pausa no aparece y vuelve al reactivarlo", async () => {
    expect(await deckIds(seeker)).toContain(providerId);
    expect((await provider.post("/api/profile/pause", { paused: true })).status).toBe(OK);
    expect(await deckIds(seeker)).not.toContain(providerId);
    await provider.post("/api/profile/pause", { paused: false });
    expect(await deckIds(seeker)).toContain(providerId);
  });

  it("la pausa con fecha pasada ya no oculta", async () => {
    await sql()`update public.profiles set paused_at = now() - interval '10 days', paused_until = current_date - 1 where id = ${providerId}`;
    expect(await deckIds(seeker)).toContain(providerId);
    await sql()`update public.profiles set paused_at = null, paused_until = null where id = ${providerId}`;
  });

  it("no muestra a terceros la pausa ni el destino habitual", async () => {
    await provider.put("/api/profile/commute", { label: "UPF Ciutadella", lat: 41.39, lng: 2.19 });
    const card = (await seeker.get<{ candidates: Record<string, unknown>[] }>("/api/candidates")).json.candidates.find((x) => x.id === providerId);
    expect(card).toBeDefined();
    expect(card).not.toHaveProperty("commute_lat");
    expect(card).not.toHaveProperty("paused_at");
  });

  it("pide confirmación a los 14 días y oculta el anuncio a los 3 sin respuesta", async () => {
    await sql()`update public.provider_profiles set confirmed_at = now() - interval '15 days' where profile_id = ${providerId}`;
    expect((await runCron()).status).toBe(OK);
    const [asked] = await sql()<{ confirm_requested_at: Date | null; available: boolean }[]>`
      select confirm_requested_at, available from public.provider_profiles where profile_id = ${providerId}`;
    expect(asked?.confirm_requested_at).not.toBeNull();
    expect(asked?.available).toBe(true);
    const [notif] = await sql()`select 1 from public.notifications where user_id = ${providerId} and type = 'listing_check'`;
    expect(notif).toBeDefined();

    await sql()`update public.provider_profiles set confirm_requested_at = now() - interval '4 days' where profile_id = ${providerId}`;
    await runCron();
    const status = (await provider.post<{ data: { available: boolean; hidden_reason: string } }>("/api/rpc/listing_status")).json.data;
    expect(status).toMatchObject({ available: false, hidden_reason: "expired" });
    expect(await deckIds(seeker)).not.toContain(providerId);

    const confirmed = (await provider.post<{ data: { available: boolean } }>("/api/rpc/confirm_listing")).json.data;
    expect(confirmed.available).toBe(true);
    expect(await deckIds(seeker)).toContain(providerId);
  });

  it("guarda respuestas rápidas propias con un máximo de 10", async () => {
    const created = await provider.post<{ id: string }>("/api/quick-replies", { body: "¡Hola! Sigue disponible." });
    expect(created.status).toBe(OK);
    expect((await seeker.get<{ replies: unknown[] }>("/api/quick-replies")).json.replies).toHaveLength(0);
    // Secuencial: el límite se comprueba fila a fila
    await Array.from({ length: 9 }, (_, i) => i).reduce<Promise<unknown>>(
      async (prev, i) => { await prev; return provider.post("/api/quick-replies", { body: `Plantilla ${i}` }); }, Promise.resolve());
    expect((await provider.post("/api/quick-replies", { body: "Una más" })).status).toBe(BAD);
    expect((await seeker.del(`/api/quick-replies/${created.json.id}`)).status).toBe(OK);
    expect((await provider.get<{ replies: unknown[] }>("/api/quick-replies")).json.replies).toHaveLength(10);
  });

  it("calcula la media de la zona con el tamaño de la muestra", async () => {
    const res = await seeker.post<{ data: { avg_price: number; samples: number }[] }>("/api/rpc/zone_price_stats", { args: { p_zone: "Sants" } });
    expect(res.json.data[0]?.samples).toBeGreaterThanOrEqual(1);
    expect(res.json.data[0]?.avg_price).toBeGreaterThan(0);
  });
});
