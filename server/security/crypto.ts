/**
 * Primitivas criptográficas propias, solo con node:crypto (sin dependencias).
 *  · Contraseñas: scrypt (N=2^16, r=8, p=1) con sal de 16 bytes.
 *  · Tokens opacos: 32 bytes aleatorios; en BD solo se guarda su SHA-256.
 *  · TOTP (RFC 6238) para la verificación en dos pasos.
 *  · Firmas HMAC para retos sin estado (captcha de prueba de trabajo).
 *
 * Los códecs de bits (base32, TOTP, ceros iniciales) usan las constantes de sus
 * RFC y bucles sobre bytes: son aritmética de bajo nivel, no lógica de negocio.
 */
/* eslint-disable ts-patterns/no-magic-numbers, ts-patterns/no-loop-statements -- códecs RFC 4648/4226/6238 a nivel de bit */
import { createHash, createHmac, randomBytes, scrypt, timingSafeEqual } from "node:crypto";

const SCRYPT = { N: 1 << 16, r: 8, p: 1, keylen: 64, maxmem: 160 * 1024 * 1024 };

function scryptAsync(password: string, salt: Buffer, N: number, r: number, p: number, keylen: number) {
  return new Promise<Buffer>((resolve, reject) => {
    scrypt(password.normalize("NFKC"), salt, keylen, { N, r, p, maxmem: SCRYPT.maxmem }, (err, key) =>
      err ? reject(err) : resolve(key),
    );
  });
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await scryptAsync(password, salt, SCRYPT.N, SCRYPT.r, SCRYPT.p, SCRYPT.keylen);
  return ["scrypt", SCRYPT.N, SCRYPT.r, SCRYPT.p, salt.toString("base64url"), key.toString("base64url")].join("$");
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [alg, n, r, p, saltB64, keyB64] = stored.split("$");
  if (alg !== "scrypt" || !saltB64 || !keyB64) return false;
  const expected = Buffer.from(keyB64, "base64url");
  const actual = await scryptAsync(password, Buffer.from(saltB64, "base64url"), Number(n), Number(r), Number(p), expected.length);
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

/** Hash ficticio para igualar tiempos cuando el email no existe. */
let dummyHash: Promise<string> | null = null;
export function getDummyHash() {
  dummyHash ??= hashPassword(randomBytes(16).toString("hex"));
  return dummyHash;
}

export function needsRehash(stored: string): boolean {
  const [, n, r, p] = stored.split("$");
  return Number(n) !== SCRYPT.N || Number(r) !== SCRYPT.r || Number(p) !== SCRYPT.p;
}

export const randomToken = (bytes = 32) => randomBytes(bytes).toString("base64url");
export const sha256 = (value: string) => createHash("sha256").update(value).digest();

export function hmac(secret: string, data: string): string {
  return createHmac("sha256", secret).update(data).digest("base64url");
}

export function safeEqual(a: string, b: string): boolean {
  const ba = Buffer.from(a);
  const bb = Buffer.from(b);
  return ba.length === bb.length && timingSafeEqual(ba, bb);
}

// ---------------------------------------------------------------------------
// TOTP (RFC 6238 / RFC 4226) — compatible con Google Authenticator, 1Password…
// ---------------------------------------------------------------------------
const B32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

export function base32Encode(buf: Buffer): string {
  let bits = 0;
  let value = 0;
  let out = "";
  for (const byte of buf) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      out += B32[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) out += B32[(value << (5 - bits)) & 31];
  return out;
}

export function base32Decode(input: string): Buffer {
  const clean = input.replace(B32_PADDING, "").replace(WHITESPACE, "").toUpperCase();
  let bits = 0;
  let value = 0;
  const out: number[] = [];
  for (const ch of clean) {
    const idx = B32.indexOf(ch);
    if (idx < 0) throw new Error("base32 inválido");
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(out);
}

export function generateTotpSecret(): string {
  return base32Encode(randomBytes(20));
}

export function totpAt(secret: string, counter: number, digits = 6): string {
  const msg = Buffer.alloc(8);
  msg.writeBigUInt64BE(BigInt(counter));
  const digest = createHmac("sha1", base32Decode(secret)).update(msg).digest();
  const offset = digest[digest.length - 1] & 0x0f;
  const code = (digest.readUInt32BE(offset) & 0x7fffffff) % 10 ** digits;
  return code.toString().padStart(digits, "0");
}

/** Acepta el código del periodo actual y ±1 (desfase de reloj de 30 s). */
// Código TOTP: acepta "123456" y "123 456" (espacios quitados antes); rechaza "12345a".
// https://regex101.com/?flavor=javascript&regex=%5E%5Cd%7B6%7D%24&testString=123456%0A12345a
const TOTP_CODE = /^\d{6}$/;
// Espacios en blanco: "123 456" → "123456".
// https://regex101.com/?flavor=javascript&regex=%5Cs%2B&testString=123%20456
const WHITESPACE = /\s+/g;
// Relleno base32 final: "ABC==" → "ABC".
// https://regex101.com/?flavor=javascript&regex=%3D%2B%24&testString=ABC%3D%3D
const B32_PADDING = /=+$/;

export function verifyTotp(secret: string, code: string, now = Date.now()): boolean {
  const clean = code.replace(WHITESPACE, "");
  if (!TOTP_CODE.test(clean)) return false;
  const counter = Math.floor(now / 30_000);
  return [-1, 0, 1].some((d) => safeEqual(totpAt(secret, counter + d), clean));
}

// ---------------------------------------------------------------------------
// Captcha propio: prueba de trabajo (hashcash). El servidor firma un reto; el
// navegador busca un nonce cuyo SHA-256 empiece por `bits` ceros. Coste ~1 s
// para una persona, caro para un bot masivo. Sin terceros ni cookies.
// ---------------------------------------------------------------------------
export interface PowChallenge {
  salt: string;
  bits: number;
  exp: number;
  sig: string;
}

export function issuePow(secret: string, bits = 16, ttlMs = 5 * 60_000): PowChallenge {
  const salt = randomToken(12);
  const exp = Date.now() + ttlMs;
  return { salt, bits, exp, sig: hmac(secret, `pow:${salt}:${bits}:${exp}`) };
}

function leadingZeroBits(buf: Buffer): number {
  let n = 0;
  for (const byte of buf) {
    if (byte === 0) {
      n += 8;
      continue;
    }
    n += Math.clz32(byte) - 24;
    break;
  }
  return n;
}

export function verifyPow(secret: string, c: PowChallenge, nonce: string): boolean {
  if (!c || typeof nonce !== "string" || nonce.length > 32) return false;
  if (c.exp < Date.now()) return false;
  if (!safeEqual(hmac(secret, `pow:${c.salt}:${c.bits}:${c.exp}`), c.sig)) return false;
  const digest = createHash("sha256").update(`${c.salt}:${nonce}`).digest();
  return leadingZeroBits(digest) >= c.bits;
}
