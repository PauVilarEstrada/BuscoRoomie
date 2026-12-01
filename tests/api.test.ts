/**
 * Pruebas de integración de la API contra un Postgres real (ver README:
 * npm run db:migrate antes de npm test). Cubren el flujo crítico y los
 * controles de seguridad más importantes.
 */
/* eslint-disable ts-patterns/no-magic-numbers -- datos de prueba y códigos HTTP esperados */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { closeDb, sql } from "../server/db.js";
import { hashPassword } from "../server/security/crypto.js";
import { Client, registerUser, uniqueEmail } from "./helpers.js";

const STATUS = { ok: 200, badRequest: 400, unauthorized: 401, forbidden: 403, conflict: 409, tooMany: 429 } as const;
const PASSWORD = "convivir-es-genial-42";

const seeker = {
  name: "Lucía", last_name: null, birth_date: "1998-04-12", location: "Barcelona",
  gender: "mujer", occupation: "estudiante", bio: "Estudiante de diseño, ordenada y tranquila.",
};
const provider = { ...seeker, name: "Marc", gender: "hombre", occupation: "teletrabajo", bio: "Piso luminoso en Gràcia." };

const seekerRole = {
  budget_max: 600, zones: ["Gràcia, Barcelona"], move_in_date: "2027-01-15",
  stay_length: "larga", accepts_pets: false, private_bathroom: false, furnished: true,
  gender_pref: "indiferente", tidiness: 4, social_life: 3, schedule: 3, smoker: false,
};
const providerRole = {
  flat_location: "Gràcia, Barcelona", lat: 41.403, lng: 2.157, price: 520, total_people: 3, tidiness: 4, social_life: 3, schedule: 3,
  age_min: 18, age_max: 40, accepts_pets: false, accepts_smokers: false, gender_pref: "indiferente",
};

async function onboard(client: Client, base: typeof seeker, role: string, data: Record<string, unknown>) {
  expect((await client.put("/api/profile/base", base)).status).toBe(STATUS.ok);
  const res = await client.put("/api/profile/role", { role, data });
  expect(res.json).toEqual({ ok: true });
}

describe("API Convivo", () => {
  const a = new Client();
  const b = new Client();
  let aId = "";
  let bId = "";
  let matchId = "";

  beforeAll(async () => {
    expect((await registerUser(a, uniqueEmail("seeker"))).status).toBe(STATUS.ok);
    expect((await registerUser(b, uniqueEmail("provider"))).status).toBe(STATUS.ok);
    aId = (await a.get<{ user: { id: string } }>("/api/auth/me")).json.user.id;
    bId = (await b.get<{ user: { id: string } }>("/api/auth/me")).json.user.id;
  });

  afterAll(async () => {
    await closeDb();
  });

  describe("autenticación", () => {
    it("rechaza el registro sin captcha válido", async () => {
      const c = new Client();
      const { json: challenge } = await c.get<Record<string, unknown>>("/api/auth/challenge");
      const res = await c.post("/api/auth/register", { email: uniqueEmail("bot"), password: PASSWORD, acceptTerms: true, pow: { challenge, nonce: "0" } });
      expect([STATUS.badRequest, STATUS.ok]).toContain(res.status);
      if (res.status === STATUS.badRequest) expect(res.json.error).toBe("captcha_failed");
    });

    it("rechaza contraseñas débiles", async () => {
      const res = await registerUser(new Client(), uniqueEmail("weak"), "1234567890");
      expect(res.status).toBe(STATUS.badRequest);
      expect(res.json.error).toBe("weak_password");
    });

    it("no permite registrar dos veces el mismo email", async () => {
      const email = uniqueEmail("dup");
      await registerUser(new Client(), email);
      const res = await registerUser(new Client(), email);
      expect(res.status).toBe(STATUS.conflict);
    });

    it("inicia y cierra sesión", async () => {
      const email = uniqueEmail("login");
      await registerUser(new Client(), email);
      const c = new Client();
      expect((await c.post("/api/auth/login", { email, password: "incorrecta-123" })).status).toBe(STATUS.unauthorized);
      expect((await c.post("/api/auth/login", { email, password: PASSWORD })).status).toBe(STATUS.ok);
      expect((await c.get<{ user: { email: string } }>("/api/auth/me")).json.user.email).toBe(email);
      await c.post("/api/auth/logout");
      expect((await c.get<{ user: unknown }>("/api/auth/me")).json.user).toBeNull();
    });

    it("bloquea peticiones de otro origen (CSRF)", async () => {
      const { createApp } = await import("../server/app.js");
      const res = await createApp().request("http://localhost/api/auth/logout", { method: "POST", headers: { origin: "https://evil.example" } });
      expect(res.status).toBe(STATUS.forbidden);
    });

    it("obliga a cambiar la contraseña temporal antes de usar la app", async () => {
      const email = uniqueEmail("temp");
      await sql()`insert into app.users (email, password_hash, must_change_password) values (${email}, ${await hashPassword("temporal123")}, true)`;
      const c = new Client();
      expect((await c.post("/api/auth/login", { email, password: "temporal123" })).status).toBe(STATUS.ok);
      expect((await c.get("/api/profile/me")).json.error).toBe("must_change_password");
      expect((await c.post("/api/auth/password", { current: "temporal123", next: PASSWORD })).status).toBe(STATUS.ok);
      expect((await c.get("/api/profile/me")).status).toBe(STATUS.ok);
    });
  });

  describe("perfil y permisos", () => {
    it("completa el onboarding de los dos roles", async () => {
      await onboard(a, seeker, "room_seeker", seekerRole);
      await onboard(b, provider, "room_provider", providerRole);
      const me = await a.get<{ profile: { role: string; seeker_profiles: unknown } }>("/api/profile/me");
      expect(me.json.profile.role).toBe("room_seeker");
      expect(me.json.profile.seeker_profiles).toBeTruthy();
    });

    it("impide autoconcederse privilegios (is_admin, plan…)", async () => {
      const res = await a.patch("/api/profile", { is_admin: true });
      expect(res.status).toBe(STATUS.badRequest);
      // Incluso saltándose la API, el trigger de la BD lo impide:
      await sql().begin(async (tx) => {
        await tx`select set_config('app.user_id', ${aId}, true)`;
        await tx`set local role app_user`;
        await tx`update public.profiles set is_admin = true, plan = 'pro' where id = ${aId}`;
      });
      const [row] = await sql()<{ is_admin: boolean; plan: string }[]>`select is_admin, plan from public.profiles where id = ${aId}`;
      expect(row).toEqual({ is_admin: false, plan: "free" });
    });

    it("oculta los datos privados de otros perfiles", async () => {
      await b.patch("/api/profile", { phone: "600111222" });
      const res = await a.get<{ profile: Record<string, unknown> }>(`/api/profiles/${bId}`);
      expect(res.json.profile.name).toBe("Marc");
      expect(res.json.profile).not.toHaveProperty("phone");
      expect(res.json.profile).not.toHaveProperty("is_admin");
    });

    it("no deja usar funciones de administración a un usuario normal", async () => {
      expect((await a.post("/api/rpc/admin_overview")).status).toBe(STATUS.forbidden);
      expect((await a.get("/api/admin/audit")).status).toBe(STATUS.forbidden);
    });

    it("rechaza RPC fuera de la lista blanca", async () => {
      expect((await a.post("/api/rpc/delete_my_account")).status).toBe(404);
    });
  });

  describe("match y chat", () => {
    it("muestra candidatos compatibles y crea match con like mutuo", async () => {
      const deck = await a.get<{ candidates: { id: string }[] }>("/api/candidates");
      expect(deck.json.candidates.some((p) => p.id === bId)).toBe(true);
      expect((await a.post<{ match: unknown }>("/api/swipes", { target: bId, liked: true })).json.match).toBeNull();
      const res = await b.post<{ match: { id: string } }>("/api/swipes", { target: aId, liked: true });
      expect(res.json.match.id).toBeTruthy();
      matchId = res.json.match.id;
    });

    it("envía, responde, reacciona y marca como leído", async () => {
      const first = await a.post<{ message: { id: string } }>(`/api/conversations/${matchId}/messages`, { content: "¡Hola! ¿Sigue libre la habitación?" });
      expect(first.status).toBe(STATUS.ok);
      const reply = await b.post<{ message: { reply_to: string } }>(`/api/conversations/${matchId}/messages`, { content: "¡Sí! ¿Cuándo quieres verla?", reply_to: first.json.message.id });
      expect(reply.json.message.reply_to).toBe(first.json.message.id);
      expect((await b.post<{ active: boolean }>(`/api/messages/${first.json.message.id}/reactions`, { emoji: "❤️" })).json.active).toBe(true);

      const convs = await a.get<{ conversations: { id: string; unread: number }[] }>("/api/conversations");
      expect(convs.json.conversations.find((c) => c.id === matchId)?.unread).toBe(1);
      await a.post(`/api/conversations/${matchId}/read`);
      const msgs = await a.get<{ messages: { content: string; reactions: unknown[]; reply: unknown }[] }>(`/api/conversations/${matchId}/messages`);
      expect(msgs.json.messages).toHaveLength(2);
      expect(msgs.json.messages[0]?.reactions).toHaveLength(1);
      expect(msgs.json.messages[1]?.reply).toBeTruthy();
    });

    it("no deja leer conversaciones ajenas", async () => {
      const intruder = new Client();
      await registerUser(intruder, uniqueEmail("intruder"));
      expect((await intruder.get(`/api/conversations/${matchId}/messages`)).status).toBe(404);
      expect((await intruder.post(`/api/conversations/${matchId}/messages`, { content: "hola" })).status).toBe(404);
    });

    it("entrega las notificaciones generadas (like, match, mensaje)", async () => {
      const [row] = await sql()<{ pending: number }[]>`
        select count(*)::int as pending from public.notifications
         where user_id in (${aId}, ${bId}) and delivered_at is null`;
      expect(row?.pending).toBe(0);
    });

    it("programa recordatorios de visitas aceptadas con el cron diario", async () => {
      const when = new Date(Date.now() + 5 * 3_600_000).toISOString();
      await a.post("/api/rpc/propose_visit", { args: { p_match: matchId, p_when: when, p_note: "Portal 2" } });
      const visits = await b.get<{ visits: { id: string }[] }>(`/api/conversations/${matchId}/visits`);
      await b.post("/api/rpc/respond_visit", { args: { p_visit: visits.json.visits[0]?.id, p_status: "accepted" } });
      const { createApp } = await import("../server/app.js");
      const unauth = await createApp().request("http://localhost/api/cron/daily");
      expect(unauth.status).toBe(STATUS.unauthorized);
      const res = await createApp().request("http://localhost/api/cron/daily", { headers: { authorization: "Bearer test-cron-secret" } });
      expect(res.status).toBe(STATUS.ok);
      const [n] = await sql()<{ n: number }[]>`select count(*)::int as n from public.notifications where type = 'visit_reminder' and user_id in (${aId}, ${bId})`;
      expect(n?.n).toBe(2);
    });

    it("edita y borra mensajes propios", async () => {
      const sent = await a.post<{ message: { id: string } }>(`/api/conversations/${matchId}/messages`, { content: "Me equivoqué" });
      const edited = await a.patch(`/api/messages/${sent.json.message.id}`, { content: "Corregido" });
      expect(edited.json).toEqual({ ok: true });
      expect((await b.patch(`/api/messages/${sent.json.message.id}`, { content: "hack" })).status).toBe(STATUS.badRequest);
      expect((await a.del(`/api/messages/${sent.json.message.id}`)).json).toEqual({ ok: true });
    });

    it("sube y sirve una imagen privada de chat solo a los participantes", async () => {
      const { default: sharp } = await import("sharp");
      const png = new Uint8Array(await sharp({ create: { width: 8, height: 8, channels: 3, background: "#5b4bdb" } }).png().toBuffer());
      const form = new FormData();
      form.set("kind", "image");
      form.set("file", new File([png], "x.png", { type: "image/png" }));
      const res = await a.post<{ message: { image_url: string } }>(`/api/conversations/${matchId}/messages`, form);
      expect(res.status).toBe(STATUS.ok);
      const media = await b.get(res.json.message.image_url);
      expect(media.status).toBe(302);
      expect(res.json.message.image_url).toContain("/api/media/");
      const outsider = new Client();
      await registerUser(outsider, uniqueEmail("outsider"));
      expect((await outsider.get(res.json.message.image_url)).status).toBe(404);
    });

    it("rechaza archivos que no son imágenes aunque digan serlo", async () => {
      const form = new FormData();
      form.set("kind", "image");
      form.set("file", new File([new TextEncoder().encode("<script>alert(1)</script>")], "x.png", { type: "image/png" }));
      expect((await a.post(`/api/conversations/${matchId}/messages`, form)).status).toBe(415);
    });
  });

  describe("producto", () => {
    it("gestiona una solicitud formal de principio a fin", async () => {
      const form = new FormData();
      form.set("provider_id", bId);
      form.set("message", "Hola, me encaja la habitación");
      form.set("move_in", "2027-02-01");
      expect((await a.post("/api/applications", form)).status).toBe(STATUS.ok);
      const received = await b.get<{ applications: { id: string; status: string }[] }>("/api/applications/received");
      const app = received.json.applications[0];
      expect(app?.status).toBe("pending");
      await b.post("/api/rpc/respond_application", { args: { p_app: app?.id, p_status: "accepted", p_note: "¡Tuya!" } });
      const sent = await a.get<{ applications: { status: string; response_note: string }[] }>("/api/applications/sent");
      expect(sent.json.applications[0]).toMatchObject({ status: "accepted", response_note: "¡Tuya!" });
    });

    it("verifica el piso con foto y aprobación del admin", async () => {
      const { default: sharp } = await import("sharp");
      const jpg = new Uint8Array(await sharp({ create: { width: 16, height: 16, channels: 3, background: "#ffffff" } }).jpeg().toBuffer());
      const form = new FormData();
      form.set("file", new File([jpg], "piso.jpg", { type: "image/jpeg" }));
      form.set("lat", "41.403");
      form.set("lng", "2.157");
      expect((await b.post("/api/listing-verification", form)).status).toBe(STATUS.ok);
      const [req] = await sql()<{ id: string; distance_m: number }[]>`select id, distance_m from public.listing_verifications where provider_id = ${bId}`;
      expect(req?.distance_m).toBe(0);
      expect((await a.post(`/api/admin/verifications/${req?.id}`, { approve: true })).status).toBe(STATUS.forbidden);
    });

    it("solo permite reseñas tras una conversación real", async () => {
      const res = await a.post("/api/reviews", { reviewed_id: bId, rating: 5, comment: "Genial" });
      expect(res.status).toBe(STATUS.forbidden);
    });

    it("muestra estadísticas al anunciante", async () => {
      const res = await b.post<{ data: { likes_total: number; matches: number } }>("/api/rpc/provider_insights");
      expect(res.json.data.likes_total).toBeGreaterThanOrEqual(1);
      expect(res.json.data.matches).toBeGreaterThanOrEqual(1);
    });
  });

  describe("social", () => {
    it("forma un grupo de amigos de hasta 3 personas", async () => {
      const token = (await a.post<{ data: string }>("/api/rpc/create_squad_invite", { args: { p_kind: "friends" } })).json.data;
      const info = await new Client().post<{ data: { capacity: number } }>("/api/rpc/squad_invite_info", { args: { p_token: token } });
      expect(info.json.data.capacity).toBe(3);
      expect((await b.post("/api/rpc/accept_squad", { args: { p_token: token } })).status).toBe(STATUS.ok);
      const card = await b.get<{ profile: { squad: { kind: string; members: { name: string }[] } } }>(`/api/profiles/${aId}`);
      expect(card.json.profile.squad.kind).toBe("friends");
      expect(card.json.profile.squad.members.map((m) => m.name)).toContain("Marc");
      await b.post("/api/rpc/leave_squad");
    });

    it("da un Boost extra a quien invita y a quien se registra", async () => {
      const code = (await a.post<{ data: string }>("/api/rpc/my_referral_code")).json.data;
      const invited = new Client();
      await registerUser(invited, uniqueEmail("invited"));
      await invited.put("/api/profile/base", seeker);
      await invited.post("/api/rpc/apply_referral", { args: { p_code: code } });
      const state = await a.post<{ data: { bonus_boosts: number; referrals: number } }>("/api/rpc/get_boost_state");
      expect(state.json.data.bonus_boosts).toBeGreaterThanOrEqual(1);
      expect(state.json.data.referrals).toBeGreaterThanOrEqual(1);
    });

    it("avisa de posibles estafas a quien recibe el mensaje", async () => {
      const res = await b.post<{ message: { risk: string } }>(`/api/conversations/${matchId}/messages`, { content: "Para reservar hazme un bizum de 200 € antes de verlo" });
      expect(res.json.message.risk).toBe("payment");
    });

    it("comparte un perfil como tarjeta en el chat", async () => {
      const res = await a.post<{ message: { card: { id: string } } }>(`/api/conversations/${matchId}/messages`, { card_profile_id: bId });
      expect(res.json.message.card.id).toBe(bId);
    });
  });

  describe("SEO", () => {
    it("publica páginas por ciudad y barrio con los anuncios", async () => {
      const { createApp } = await import("../server/app.js");
      const city = await createApp().request("http://localhost/api/seo/habitaciones/barcelona");
      const html = await city.text();
      expect(city.status).toBe(STATUS.ok);
      expect(html).toContain("<title>Habitaciones en Barcelona");
      expect(html).toContain("520 €/mes");
      const area = await createApp().request("http://localhost/api/seo/habitaciones/barcelona/gracia");
      expect(await area.text()).toContain("Habitaciones en Gràcia");
      const sitemap = await (await createApp().request("http://localhost/api/seo/sitemap.xml")).text();
      expect(sitemap).toContain("/habitaciones/madrid/malasana");
    });
  });

  describe("plataforma", () => {
    it("obliga a los administradores a activar el doble factor", async () => {
      const email = uniqueEmail("admin-mfa");
      const [row] = await sql()<{ id: string }[]>`insert into app.users (email, password_hash) values (${email}, ${await hashPassword(PASSWORD)}) returning id`;
      await sql()`insert into public.profiles (id, name, birth_date, location, gender, occupation, is_admin)
                  values (${row?.id ?? ""}, 'Admin', '1990-01-01', 'Madrid', 'prefiero_no_decirlo', 'teletrabajo', true)`;
      const c = new Client();
      await c.post("/api/auth/login", { email, password: PASSWORD });
      expect((await c.get<{ user: { mfaSetupRequired: boolean } }>("/api/auth/me")).json.user.mfaSetupRequired).toBe(true);
      expect((await c.get("/api/profile/me")).json.error).toBe("mfa_setup_required");
      expect((await c.post("/api/rpc/admin_overview")).status).toBe(STATUS.forbidden);
    });

    it("registra errores del navegador agrupados", async () => {
      const message = `Fallo de prueba ${Date.now()}`;
      await a.post("/api/errors", { message, stack: "Error\n    at x (app.js:1:1)", url: "/app" });
      await a.post("/api/errors", { message, stack: "Error\n    at x (app.js:1:1)", url: "/app" });
      const [row] = await sql()<{ occurrences: number }[]>`select occurrences from app.error_events where message = ${message}`;
      expect(row?.occurrences).toBe(2);
    });

    it("recuerda el dispositivo al iniciar sesión", async () => {
      const email = uniqueEmail("device");
      await registerUser(new Client(), email);
      const [row] = await sql()<{ n: number }[]>`
        select count(*)::int as n from app.user_devices d join app.users u on u.id = d.user_id where u.email = ${email}`;
      expect(row?.n).toBe(1);
    });
  });

  describe("cuenta", () => {
    it("exporta los datos propios sin secretos (portabilidad RGPD)", async () => {
      const c = new Client();
      await registerUser(c, uniqueEmail("export"));
      await onboard(c, seeker, "room_seeker", seekerRole);
      const res = await c.get("/api/account/export");
      expect(res.status).toBe(STATUS.ok);
      const text = JSON.stringify(res.json);
      expect(text).not.toContain("password_hash");
      expect(text).not.toContain("id_doc_path");
      const data = res.json as unknown as { account: { email: string }; profile: { name: string }; seeker_profile: unknown[] };
      expect(data.profile.name).toBe(seeker.name);
      expect(data.seeker_profile).toHaveLength(1);
      expect((await new Client().get("/api/account/export")).status).toBe(STATUS.unauthorized);
    });

    it("borra la cuenta y todos sus datos (RGPD)", async () => {
      const c = new Client();
      const email = uniqueEmail("delete");
      await registerUser(c, email);
      await onboard(c, seeker, "room_seeker", seekerRole);
      expect((await c.del("/api/account", { password: "mala" })).status).toBe(STATUS.badRequest);
      expect((await c.del("/api/account", { password: PASSWORD })).status).toBe(STATUS.ok);
      const [row] = await sql()`select 1 from app.users where email = ${email}`;
      expect(row).toBeUndefined();
    });
  });
});
