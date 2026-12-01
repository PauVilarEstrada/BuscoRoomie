/**
 * Cliente de pruebas: llama a la app Hono en proceso (sin red) conservando
 * la cookie de sesión, como haría un navegador.
 */
import { createHash } from "node:crypto";
import { createApp } from "../server/app.js";
import type { PowChallenge } from "../server/security/crypto.js";

const app = createApp();
const ORIGIN = "http://localhost:5173";

export interface Res<T = Record<string, unknown>> {
  status: number;
  json: T;
}

const OCTET = 256;
const randomOctet = () => Math.floor(Math.random() * OCTET);

function encodeBody(payload: unknown): BodyInit | undefined {
  if (payload === undefined) return undefined;
  return payload instanceof FormData ? payload : JSON.stringify(payload);
}

export class Client {
  private cookie = "";
  private readonly ip = `10.${randomOctet()}.${randomOctet()}.${randomOctet()}`;
  private readonly device = crypto.randomUUID();

  async req<T = Record<string, unknown>>(method: string, path: string, payload?: unknown): Promise<Res<T>> {
    const isForm = payload instanceof FormData;
    const headers: Record<string, string> = { origin: ORIGIN, cookie: this.cookie, "x-forwarded-for": this.ip, "x-device-id": this.device };
    if (payload !== undefined && !isForm) headers["content-type"] = "application/json";
    const res = await app.request(`http://localhost${path}`, {
      method,
      headers,
      body: encodeBody(payload),
      redirect: "manual",
    });
    const setCookie = res.headers.get("set-cookie");
    if (setCookie) this.cookie = setCookie.split(";")[0] ?? "";
    const text = await res.text();
    return { status: res.status, json: (text ? JSON.parse(text) : {}) as T };
  }

  get = <T = Record<string, unknown>>(path: string) => this.req<T>("GET", path);
  post = <T = Record<string, unknown>>(path: string, payload?: unknown) => this.req<T>("POST", path, payload ?? {});
  put = <T = Record<string, unknown>>(path: string, payload?: unknown) => this.req<T>("PUT", path, payload ?? {});
  patch = <T = Record<string, unknown>>(path: string, payload?: unknown) => this.req<T>("PATCH", path, payload ?? {});
  del = <T = Record<string, unknown>>(path: string, payload?: unknown) => this.req<T>("DELETE", path, payload);
}

const BITS_PER_BYTE = 8;
const BYTE_MASK_SHIFT = 8;
const RADIX = 36;
const SUFFIX_START = 2;
const SUFFIX_END = 8;

function hasLeadingZeroBits(d: Buffer, bits: number): boolean {
  const zeroBytes = Math.floor(bits / BITS_PER_BYTE);
  const restBits = bits % BITS_PER_BYTE;
  const fullOk = d.subarray(0, zeroBytes).every((b) => b === 0);
  return fullOk && (restBits === 0 || (d[zeroBytes] ?? 0) >> (BYTE_MASK_SHIFT - restBits) === 0);
}

/** Resuelve el captcha de prueba de trabajo como lo hace el navegador. */
export function solvePow(c: PowChallenge): string {
  let nonce = 0;
  // eslint-disable-next-line ts-patterns/no-loop-statements -- búsqueda por fuerza bruta de duración desconocida
  while (!hasLeadingZeroBits(createHash("sha256").update(`${c.salt}:${nonce}`).digest(), c.bits)) nonce += 1;
  return String(nonce);
}

export const uniqueEmail = (tag: string) => `${tag}-${Date.now()}-${Math.random().toString(RADIX).slice(SUFFIX_START, SUFFIX_END)}@example.test`;

export async function registerUser(client: Client, email: string, password = "convivir-es-genial-42") {
  const { json: challenge } = await client.get<PowChallenge>("/api/auth/challenge");
  return client.post("/api/auth/register", { email, password, acceptTerms: true, pow: { challenge, nonce: solvePow(challenge) } });
}
