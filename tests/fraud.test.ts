/**
 * Antifraude y seguridad: fotos copiadas entre cuentas, límite de mensajes
 * sin email verificado e informes de CSP.
 */
/* eslint-disable ts-patterns/no-magic-numbers -- datos de prueba y códigos HTTP esperados */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../server/app.js";
import { closeDb, sql } from "../server/db.js";
import { Client, registerUser, uniqueEmail } from "./helpers.js";

const OK = 200;
const TOO_MANY = 429;
const NO_CONTENT = 204;
const UNVERIFIED_MAX = 30;
const base = { last_name: null, birth_date: "1995-06-01", gender: "hombre", occupation: "teletrabajo", bio: "Ordenado.", location: "Valencia" };
const seekerData = {
  budget_max: 650, zones: ["Ruzafa, Valencia"], move_in_date: "2027-04-01", stay_length: "larga", accepts_pets: false,
  private_bathroom: false, furnished: true, gender_pref: "indiferente", tidiness: 3, social_life: 3, schedule: 3, smoker: false,
};

async function onboard(c: Client, name: string) {
  await registerUser(c, uniqueEmail(name));
  await c.put("/api/profile/base", { ...base, name });
  await c.put("/api/profile/role", { role: "room_seeker", data: seekerData });
  return (await c.get<{ user: { id: string } }>("/api/auth/me")).json.user.id;
}

/** Imagen con textura (degradado + bandas) para que la huella no sea plana. */
async function texturedJpeg(shift = 0): Promise<File> {
  const { default: sharp } = await import("sharp");
  const W = 64;
  const raw = Buffer.alloc(W * W * 3);
  raw.forEach((_, i) => {
    const px = Math.floor(i / 3);
    const x = px % W;
    const y = Math.floor(px / W);
    raw[i] = (x * 4 + ((y >> 3) % 2) * 120 + shift) & 255; // eslint-disable-line no-bitwise -- patrón de prueba
  });
  const jpg = await sharp(raw, { raw: { width: W, height: W, channels: 3 } }).jpeg({ quality: 80 }).toBuffer();
  return new File([new Uint8Array(jpg)], "foto.jpg", { type: "image/jpeg" });
}

async function uploadPhoto(c: Client, file: File) {
  const form = new FormData();
  form.set("file", file);
  form.set("kind", "flat");
  return c.post<{ photo: { id: string } }>("/api/photos", form);
}

describe("antifraude", () => {
  const a = new Client();
  const b = new Client();
  let aId = "";
  let bId = "";

  beforeAll(async () => {
    aId = await onboard(a, "Toni");
    bId = await onboard(b, "Xavi");
  });

  afterAll(async () => {
    await closeDb();
  });

  it("marca la misma foto subida por otra cuenta, aunque se recomprima", async () => {
    const first = await uploadPhoto(a, await texturedJpeg());
    expect(first.status).toBe(OK);
    const copy = await uploadPhoto(b, await texturedJpeg(2));
    expect(copy.status).toBe(OK);
    const [flag] = await sql()<{ distance: number }[]>`
      select distance from app.photo_flags where photo_id = ${copy.json.photo.id} and match_id = ${first.json.photo.id}`;
    expect(flag?.distance).toBeLessThanOrEqual(6);
    const [own] = await sql()<{ phash: string | null }[]>`select phash::text from public.photos where id = ${first.json.photo.id}`;
    expect(own?.phash).toHaveLength(64);
  });

  it("no expone la huella de las fotos a otros usuarios", async () => {
    const res = await a.get<{ profile: { photos: Record<string, unknown>[] } }>(`/api/profiles/${bId}`);
    const card = res.json.profile;
    expect(card?.photos[0]).toBeDefined();
    expect(card?.photos[0]).not.toHaveProperty("phash");
  });

  it("limita los mensajes de cuentas sin email verificado", async () => {
    await a.post("/api/swipes", { target: bId, liked: true });
    const match = await b.post<{ match: { id: string } }>("/api/swipes", { target: aId, liked: true });
    const id = match.json.match.id;
    await sql()`delete from app.rate_limits where key like ${`%${aId}%`}`;
    const results = await Array.from({ length: UNVERIFIED_MAX + 1 }, (_, i) => i).reduce<Promise<number[]>>(async (prev, i) => {
      const acc = await prev;
      if (acc.includes(TOO_MANY)) return acc;
      const r = await a.post(`/api/conversations/${id}/messages`, { content: `Mensaje ${i}` });
      return [...acc, r.status];
    }, Promise.resolve([]));
    expect(results).toContain(TOO_MANY);
    const blocked = await a.post<{ error: { code: string } }>(`/api/conversations/${id}/messages`, { content: "otro" });
    expect(JSON.stringify(blocked.json)).toContain("verify_email_to_continue");

    // Con el email confirmado desaparece el límite diario
    await sql()`update app.users set email_confirmed_at = now() where id = ${aId}`;
    expect((await a.post(`/api/conversations/${id}/messages`, { content: "ya verificado" })).status).toBe(OK);
  });

  it("registra informes CSP y descarta los de extensiones", async () => {
    const app = createApp();
    const report = (blocked: string) => app.request("http://localhost/api/csp-report", {
      method: "POST",
      headers: { "content-type": "application/csp-report" },
      body: JSON.stringify({ "csp-report": { "document-uri": "https://convivo.test/app", "violated-directive": "script-src", "blocked-uri": blocked } }),
    });
    expect((await report("https://evil.example/x.js")).status).toBe(NO_CONTENT);
    expect((await report("chrome-extension://abc/inject.js")).status).toBe(NO_CONTENT);
    const rows = await sql()<{ message: string }[]>`select message from app.error_events where source = 'csp' and message like '%evil.example%'`;
    expect(rows).toHaveLength(1);
    const ext = await sql()`select 1 from app.error_events where source = 'csp' and message like '%abc%'`;
    expect(ext).toHaveLength(0);
  });
});
