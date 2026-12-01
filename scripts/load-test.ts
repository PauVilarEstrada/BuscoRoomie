/**
 * Prueba de carga propia (sin k6 ni servicios externos) del flujo con más
 * tráfico: RoomMatch (candidatos + swipes) y chat (enviar y leer mensajes).
 *
 * Uso (contra un entorno de pruebas, NUNCA contra producción):
 *   LOAD_URL=http://localhost:8787 LOAD_USERS=40 LOAD_SECONDS=60 npx tsx scripts/load-test.ts
 *
 * Crea usuarios de prueba (email @load.test), los empareja de dos en dos y
 * durante LOAD_SECONDS cada uno repite: candidatos → swipe → mensaje → leer.
 * Imprime peticiones por segundo y percentiles de latencia por operación.
 */
/* eslint-disable ts-patterns/no-magic-numbers -- datos de prueba, percentiles y anchos de columna del informe */
import { createHash } from "node:crypto";

const BASE = process.env.LOAD_URL ?? "http://localhost:8787";
const USERS = Number(process.env.LOAD_USERS ?? "20");
const SECONDS = Number(process.env.LOAD_SECONDS ?? "30");
const PASSWORD = "carga-de-prueba-2026";
const MS_PER_S = 1000;
const PERCENTILES = [0.5, 0.95, 0.99] as const;
const BITS_PER_BYTE = 8;
const PAIR = 2;

interface Challenge { salt: string; bits: number; exp: number; sig: string }

if (/convivo\.(app|es|com)|vercel\.app/.test(BASE)) { // eslint-disable-line ts-patterns/require-regex-example -- bloquea dominios de producción
  throw new Error("La prueba de carga no se ejecuta contra producción.");
}

function solvePow(c: Challenge): string {
  const ok = (d: Buffer) => {
    const full = Math.floor(c.bits / BITS_PER_BYTE);
    const rest = c.bits % BITS_PER_BYTE;
    return d.subarray(0, full).every((b) => b === 0) && (rest === 0 || (d[full] ?? 0) >> (BITS_PER_BYTE - rest) === 0);
  };
  let n = 0;
  // eslint-disable-next-line ts-patterns/no-loop-statements -- búsqueda por fuerza bruta de duración desconocida
  while (!ok(createHash("sha256").update(`${c.salt}:${n}`).digest())) n += 1;
  return String(n);
}

const samples = new Map<string, number[]>();
let errors = 0;

class User {
  cookie = "";
  id = "";
  readonly ip = `10.77.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}`;

  async call<T>(label: string, method: string, path: string, body?: unknown): Promise<T | null> {
    const t0 = performance.now();
    const res = await fetch(`${BASE}${path}`, {
      method,
      headers: { origin: BASE, cookie: this.cookie, "content-type": "application/json", "x-forwarded-for": this.ip },
      body: body === undefined ? undefined : JSON.stringify(body),
    }).catch(() => null);
    const ms = performance.now() - t0;
    if (!res || res.status >= 500) errors += 1;
    if (label) samples.set(label, [...(samples.get(label) ?? []), ms]);
    const set = res?.headers.get("set-cookie");
    if (set) this.cookie = set.split(";")[0] ?? "";
    return res?.ok ? ((await res.json().catch(() => null)) as T) : null;
  }

  async signUp(i: number, role: "room_seeker" | "room_provider") {
    const ch = await this.call<Challenge>("", "GET", "/api/auth/challenge");
    if (!ch) throw new Error("La API no responde");
    await this.call("", "POST", "/api/auth/register", {
      email: `load-${Date.now()}-${i}@load.test`, password: PASSWORD, acceptTerms: true, pow: { challenge: ch, nonce: solvePow(ch) },
    });
    await this.call("", "PUT", "/api/profile/base", {
      name: `Carga${i}`, last_name: null, birth_date: "1996-01-01", location: "Barcelona", gender: i % PAIR ? "mujer" : "hombre",
      occupation: "estudiante", bio: "Usuario de prueba de carga.",
    });
    await this.call("", "PUT", "/api/profile/role", role === "room_seeker"
      ? { role, data: { budget_max: 700, zones: ["Barcelona"], move_in_date: "2027-01-01", stay_length: "larga", accepts_pets: false,
          private_bathroom: false, furnished: true, gender_pref: "indiferente", tidiness: 3, social_life: 3, schedule: 3, smoker: false } }
      : { role, data: { flat_location: "Eixample, Barcelona", lat: 41.39, lng: 2.16, price: 550, total_people: 3, tidiness: 3, social_life: 3,
          schedule: 3, age_min: 18, age_max: 50, accepts_pets: false, accepts_smokers: false, gender_pref: "indiferente" } });
    this.id = (await this.call<{ user: { id: string } }>("", "GET", "/api/auth/me"))?.user.id ?? "";
  }
}

const pct = (xs: number[], p: number) => [...xs].sort((a, b) => a - b)[Math.min(xs.length - 1, Math.floor(xs.length * p))] ?? 0;

async function main() {
  console.info(`Preparando ${USERS} usuarios contra ${BASE}…`);
  const users = Array.from({ length: USERS }, () => new User());
  await Promise.all(users.map((u, i) => u.signUp(i, i % PAIR ? "room_provider" : "room_seeker")));

  // Parejas seeker–provider con match para poder chatear
  const pairs = Array.from({ length: Math.floor(USERS / PAIR) }, (_, k) => [users[k * PAIR], users[k * PAIR + 1]] as const);
  const matches = await Promise.all(pairs.map(async ([a, b]) => {
    if (!a || !b) return null;
    await a.call("", "POST", "/api/swipes", { target: b.id, liked: true });
    const m = await b.call<{ match: { id: string } | null }>("", "POST", "/api/swipes", { target: a.id, liked: true });
    return m?.match?.id ?? null;
  }));

  samples.clear();
  errors = 0;
  const end = Date.now() + SECONDS * MS_PER_S;
  console.info(`Carga durante ${SECONDS} s…`);
  await Promise.all(pairs.map(async ([a, b], k) => {
    const matchId = matches[k];
    let n = 0;
    // eslint-disable-next-line ts-patterns/no-loop-statements -- bucle de carga hasta agotar el tiempo
    while (Date.now() < end && a && b) {
      await a.call("candidatos", "GET", "/api/candidates");
      await b.call("bandeja", "GET", "/api/conversations");
      if (matchId) {
        await a.call("enviar mensaje", "POST", `/api/conversations/${matchId}/messages`, { content: `Mensaje de carga ${n}` });
        await b.call("leer mensajes", "GET", `/api/conversations/${matchId}/messages?limit=40`);
      }
      await b.call("sincronizar", "GET", "/api/sync");
      n += 1;
    }
  }));

  const total = [...samples.values()].reduce((s, xs) => s + xs.length, 0);
  console.info(`\n${total} peticiones en ${SECONDS} s → ${(total / SECONDS).toFixed(1)} peticiones/s · errores 5xx o de red: ${errors}\n`);
  console.info(["operación".padEnd(18), "n".padStart(6), ...PERCENTILES.map((p) => `p${p * 100}`.padStart(8))].join(" "));
  [...samples.entries()].forEach(([label, xs]) => {
    console.info([label.padEnd(18), String(xs.length).padStart(6), ...PERCENTILES.map((p) => `${pct(xs, p).toFixed(0)} ms`.padStart(8))].join(" "));
  });
  console.info("\nLimpieza: delete from app.users where email like '%@load.test';");
}

await main();
