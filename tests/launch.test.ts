/**
 * Lanzamiento: correos y avisos en los 5 idiomas, formulario de contacto
 * antispam y analítica de visitas sin cookies.
 */
/* eslint-disable ts-patterns/no-magic-numbers -- datos de prueba y códigos HTTP esperados */
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { createApp } from "../server/app.js";
import { closeDb, sql } from "../server/db.js";
import { buildMessage, TEMPLATES } from "../server/notify.js";
import { LANGS, MAIL, negotiate, render } from "../server/messages.js";
import type { PowChallenge } from "../server/security/crypto.js";
import { Client, registerUser, solvePow, uniqueEmail } from "./helpers.js";

const OK = 200;
const BAD = 400;
const NO_CONTENT = 204;
const TOO_MANY = 429;
const SLOW = 3000; // el formulario exige > 2,5 s abierto

async function contactBody(c: Client, over: Record<string, unknown> = {}) {
  const { json: challenge } = await c.get<PowChallenge>("/api/auth/challenge");
  return {
    name: "Ana", email: uniqueEmail("contacto"), subject: "Una duda sobre Convivo", message: "Hola, quería saber cómo verificar mi piso.",
    lang: "es", accept: true, website: "", elapsed: SLOW, pow: { challenge, nonce: solvePow(challenge) }, ...over,
  };
}

const rows = async (email: string) => sql()<{ source: string; contact_name: string; lang: string }[]>`
  select source, contact_name, lang from public.support_tickets where email = ${email}`;

describe("textos del servidor en 5 idiomas", () => {
  it("cada mensaje de correo existe en todos los idiomas y sin marcadores sin resolver", () => {
    Object.entries(MAIL).forEach(([key, msg]) => {
      LANGS.forEach((lang) => {
        expect(msg[lang], `${key} en ${lang}`).toBeTruthy();
        const text = render(msg, lang, { url: "u", min: 1, label: "l", ip: "i", date: "d", n: 1, city: "c", name: "n", message: "m" });
        expect(text, `${key} en ${lang}`).not.toMatch(/\{\{/);
      });
    });
  });

  it("cada aviso push/correo tiene título y texto en todos los idiomas", () => {
    Object.entries(TEMPLATES).forEach(([type, tpl]) => {
      LANGS.forEach((lang) => {
        const msg = buildMessage(tpl, type, lang, "Marta", { city: "Valencia", when_at: "2027-03-05T17:00:00Z", status: "approved" });
        expect(msg.title, `${type}/${lang}`).toBeTruthy();
        expect(msg.body, `${type}/${lang}`).toBeTruthy();
        expect(`${msg.title} ${msg.body}`, `${type}/${lang}`).not.toMatch(/\{\{/);
      });
    });
  });

  it("el recordatorio de visita formatea la fecha en el idioma del usuario", () => {
    const tpl = TEMPLATES.visit_reminder!;
    const en = buildMessage(tpl, "visit_reminder", "en", "Marta", { when_at: "2027-03-05T17:00:00Z" });
    const it = buildMessage(tpl, "visit_reminder", "it", "Marta", { when_at: "2027-03-05T17:00:00Z" });
    expect(en.body).toContain("March");
    expect(it.body).toContain("marzo");
    expect(en.body).toContain("with Marta");
  });

  it("elige el idioma por Accept-Language y cae al castellano", () => {
    expect(negotiate("ca-ES,ca;q=0.9,en;q=0.8")).toBe("ca");
    expect(negotiate("de-DE,fr;q=0.5")).toBe("fr");
    expect(negotiate("ja")).toBe("es");
    expect(negotiate(undefined)).toBe("es");
  });
});

describe("idioma del usuario", () => {
  const spy = vi.spyOn(console, "info").mockImplementation(() => undefined);
  afterEach(() => spy.mockClear());
  afterAll(() => spy.mockRestore());
  afterAll(async () => { await closeDb(); });

  it("el correo de verificación sale en el idioma del registro y se guarda en la cuenta", async () => {
    const c = new Client();
    const email = uniqueEmail("fr");
    const { json: challenge } = await c.get<PowChallenge>("/api/auth/challenge");
    const res = await c.post("/api/auth/register", { email, password: "convivir-es-genial-42", acceptTerms: true, lang: "fr", pow: { challenge, nonce: solvePow(challenge) } });
    expect(res.status).toBe(OK);
    const mail = spy.mock.calls.map((a) => String(a[0])).find((m) => m.includes(email)) ?? "";
    expect(mail).toContain("Confirme ton e-mail sur Convivo");
    const [row] = await sql()<{ lang: string }[]>`select lang from app.users where email = ${email}`;
    expect(row?.lang).toBe("fr");
  });

  it("el idioma se puede cambiar y solo admite los 5 soportados", async () => {
    const c = new Client();
    const email = uniqueEmail("lang");
    await registerUser(c, email);
    expect((await c.put("/api/profile/lang", { lang: "ca" })).status).toBe(OK);
    const [row] = await sql()<{ lang: string }[]>`select lang from app.users where email = ${email}`;
    expect(row?.lang).toBe("ca");
    expect((await c.put("/api/profile/lang", { lang: "de" })).status).toBe(BAD);
  });
});

describe("formulario de contacto", () => {
  beforeAll(async () => { await sql()`select 1`; });

  it("guarda el mensaje como ticket de contacto sin cuenta", async () => {
    const c = new Client();
    const body = await contactBody(c, { lang: "it" });
    expect((await c.post("/api/contact", body)).status).toBe(OK);
    const [t] = await rows(body.email as string);
    expect(t).toMatchObject({ source: "contact", contact_name: "Ana", lang: "it" });
  });

  it("descarta en silencio lo que rellena el campo trampa o llega demasiado rápido", async () => {
    const c = new Client();
    const trap = await contactBody(c, { website: "http://spam.example" });
    expect((await c.post("/api/contact", trap)).status).toBe(OK);
    expect(await rows(trap.email as string)).toHaveLength(0);
    const fast = await contactBody(c, { elapsed: 300 });
    expect((await c.post("/api/contact", fast)).status).toBe(OK);
    expect(await rows(fast.email as string)).toHaveLength(0);
  });

  it("rechaza prueba de trabajo inválida, demasiados enlaces y datos incompletos", async () => {
    const c = new Client();
    const bad = await contactBody(c);
    expect((await c.post("/api/contact", { ...bad, pow: { ...bad.pow, nonce: "x" } })).status).toBe(BAD);
    expect((await c.post("/api/contact", await contactBody(c, { message: "http://a.es http://b.es http://c.es http://d.es mira" }))).status).toBe(BAD);
    expect((await c.post("/api/contact", await contactBody(c, { message: "corto" }))).status).toBe(BAD);
    expect((await c.post("/api/contact", await contactBody(c, { email: "no-es-un-email" }))).status).toBe(BAD);
    expect((await c.post("/api/contact", await contactBody(c, { accept: false }))).status).toBe(BAD);
  });

  it("limita los envíos por IP", async () => {
    const c = new Client();
    const statuses: number[] = [];
    for (let i = 0; i < 7; i += 1) statuses.push((await c.post("/api/contact", await contactBody(c))).status);
    expect(statuses.slice(0, 5).every((s) => s === OK)).toBe(true);
    expect(statuses.at(-1)).toBe(TOO_MANY);
  });
});

describe("analítica de visitas", () => {
  const app = createApp();
  const today = () => sql()<{ views: number }[]>`select coalesce(sum(views), 0)::int as views from app.web_stats where path = '/test-visita'`;
  const hit = (headers: Record<string, string> = {}, path = "/test-visita") =>
    app.request("http://localhost/api/hit", {
      method: "POST",
      headers: { origin: "http://localhost:5173", "content-type": "application/json", "x-forwarded-for": `10.9.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}`, ...headers },
      body: JSON.stringify({ path, referrer: "https://www.google.com/search?q=piso", lang: "ca" }),
    });

  it("cuenta la visita sin guardar IP ni cookies y agrupa por procedencia", async () => {
    const before = (await today())[0]!.views;
    const res = await hit({ "user-agent": "Mozilla/5.0 (iPhone; Mobile)" });
    expect(res.status).toBe(NO_CONTENT);
    expect(res.headers.get("set-cookie")).toBeNull();
    expect((await today())[0]!.views).toBe(before + 1);
    const [row] = await sql()<{ referrer: string; device: string; lang: string }[]>`
      select referrer, device, lang from app.web_stats where path = '/test-visita' order by day desc limit 1`;
    expect(row).toMatchObject({ referrer: "www.google.com", device: "mobile", lang: "ca" });
  });

  it("respeta No rastrear y Global Privacy Control, y no cuenta la app con sesión", async () => {
    const before = (await today())[0]!.views;
    expect((await hit({ dnt: "1" })).status).toBe(NO_CONTENT);
    expect((await hit({ "sec-gpc": "1" })).status).toBe(NO_CONTENT);
    expect((await hit({}, "/app/match")).status).toBe(NO_CONTENT);
    expect((await today())[0]!.views).toBe(before);
    expect((await sql()`select 1 from app.web_stats where path = '/app/match'`)).toHaveLength(0);
  });
});
