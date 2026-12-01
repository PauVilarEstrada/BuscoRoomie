/**
 * SEO: datos estructurados, páginas por universidad, robots.txt dinámico,
 * página para compartir e imagen Open Graph.
 */
/* eslint-disable ts-patterns/no-magic-numbers -- códigos HTTP y tamaños esperados */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../server/app.js";
import { closeDb } from "../server/db.js";
import { Client, registerUser, uniqueEmail } from "./helpers.js";

const app = createApp();
const get = (path: string) => app.request(`http://localhost${path}`);

describe("SEO", () => {
  const provider = new Client();
  let id = "";

  beforeAll(async () => {
    await registerUser(provider, uniqueEmail("seo"));
    await provider.put("/api/profile/base", {
      name: "Marta", last_name: null, birth_date: "1990-05-05", location: "Barcelona", gender: "mujer", occupation: "teletrabajo", bio: "Piso tranquilo.",
    });
    await provider.put("/api/profile/role", {
      role: "room_provider",
      data: { flat_location: "Poblenou, Barcelona", lat: 41.4005, lng: 2.1965, price: 560, total_people: 3, tidiness: 4, social_life: 3,
        schedule: 3, age_min: 18, age_max: 45, accepts_pets: false, accepts_smokers: false, gender_pref: "indiferente" },
    });
    id = (await provider.get<{ user: { id: string } }>("/api/auth/me")).json.user.id;
  });

  afterAll(async () => {
    await closeDb();
  });

  it("incluye migas de pan y lista de anuncios en JSON-LD", async () => {
    const html = await (await get("/api/seo/habitaciones/barcelona")).text();
    const blocks = [...html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/gs)].map((m) => JSON.parse(m[1] ?? "null"));
    const types = blocks.flat().map((b: { "@type": string }) => b["@type"]);
    expect(types).toEqual(expect.arrayContaining(["BreadcrumbList", "ItemList"]));
    expect(html).toContain("/habitaciones/barcelona/cerca-de/upf-poblenou");
  });

  it("muestra habitaciones cerca de una universidad con distancia y trayecto", async () => {
    const res = await get("/api/seo/habitaciones/barcelona/cerca-de/upf-poblenou");
    const html = await res.text();
    expect(res.status).toBe(200);
    expect(html).toContain("Habitaciones cerca de la UPF");
    expect(html).toContain(`/s/${id}`);
    expect(html).toMatch(/min en transporte/);
    expect((await get("/api/seo/habitaciones/barcelona/cerca-de/no-existe")).status).toBe(302);
  });

  it("publica robots.txt con la URL absoluta del sitemap", async () => {
    const txt = await (await get("/api/seo/robots.txt")).text();
    expect(txt).toContain("Sitemap: http://localhost/sitemap.xml");
    expect(txt).toContain("Disallow: /app");
    const sitemap = await (await get("/api/seo/sitemap.xml")).text();
    expect(sitemap).toContain("/habitaciones/madrid/cerca-de/ucm-moncloa");
  });

  it("genera la página para compartir con vista previa y redirección", async () => {
    const html = await (await get(`/api/seo/s/${id}`)).text();
    expect(html).toContain("Habitación en Poblenou, Barcelona · 560 €/mes");
    expect(html).toContain(`/api/seo/og/${id}.jpg`);
    expect(html).toContain(`url=/u/${id}`);
    expect(html).toContain("noindex");
  });

  it("genera una imagen Open Graph de 1200×630", async () => {
    const res = await get(`/api/seo/og/${id}.jpg`);
    expect(res.headers.get("content-type")).toBe("image/jpeg");
    const { default: sharp } = await import("sharp");
    const meta = await sharp(new Uint8Array(await res.arrayBuffer())).metadata();
    expect([meta.width, meta.height]).toEqual([1200, 630]);
  });
});
