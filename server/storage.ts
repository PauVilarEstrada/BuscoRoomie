/**
 * Almacenamiento de ficheros con dos motores intercambiables:
 *  · Supabase Storage (producción), siempre desde el servidor con la clave de
 *    servicio: el navegador nunca sube directamente ni conoce esa clave.
 *  · Disco local (desarrollo), servido por /api/files con URLs firmadas.
 *
 * Buckets:
 *  · photos    → público (fotos de perfil y piso; rutas aleatorias).
 *  · chat      → privado (imágenes y audios de chats; URL firmada tras comprobar permiso).
 *  · documents → privado (documentos de identidad; solo admins).
 */
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, join, normalize, resolve } from "node:path";
import { env } from "./env.js";
import { fail, HTTP } from "./http.js";
import { hmac, randomToken, safeEqual } from "./security/crypto.js";

export type Bucket = "photos" | "chat" | "documents";
export const BUCKETS: Record<Bucket, { public: boolean }> = {
  photos: { public: true },
  chat: { public: false },
  documents: { public: false },
};

const SIGNED_TTL_S = 3600;
const MS_PER_S = 1000;
const RANDOM_NAME_BYTES = 16;

const useSupabase = () => Boolean(env().SUPABASE_URL && env().SUPABASE_SERVICE_ROLE_KEY);

function supabaseHeaders(extra: Record<string, string> = {}) {
  const key = env().SUPABASE_SERVICE_ROLE_KEY ?? "";
  return { Authorization: `Bearer ${key}`, apikey: key, ...extra };
}

function localPath(bucket: Bucket, path: string): string {
  const root = resolve(env().LOCAL_STORAGE_DIR);
  const full = resolve(root, bucket, normalize(path));
  if (!full.startsWith(join(root, bucket))) fail(HTTP.badRequest, "bad_path", "Ruta no válida.");
  return full;
}

// ---------------------------------------------------------------------------
// Detección del tipo real del fichero por su firma binaria (no por la extensión
// ni por el Content-Type que envía el cliente, que se pueden falsificar).
// ---------------------------------------------------------------------------
export type FileKind = "image" | "audio" | "pdf";

interface Signature {
  mime: string;
  ext: string;
  kind: FileKind;
  offset: number;
  bytes: readonly number[];
}

/* eslint-disable ts-patterns/no-magic-numbers -- firmas binarias de formatos de fichero */
const SIGNATURES: readonly Signature[] = [
  { mime: "image/jpeg", ext: "jpg", kind: "image", offset: 0, bytes: [0xff, 0xd8, 0xff] },
  { mime: "image/png", ext: "png", kind: "image", offset: 0, bytes: [0x89, 0x50, 0x4e, 0x47] },
  { mime: "image/webp", ext: "webp", kind: "image", offset: 8, bytes: [0x57, 0x45, 0x42, 0x50] },
  { mime: "image/gif", ext: "gif", kind: "image", offset: 0, bytes: [0x47, 0x49, 0x46, 0x38] },
  { mime: "application/pdf", ext: "pdf", kind: "pdf", offset: 0, bytes: [0x25, 0x50, 0x44, 0x46] },
  { mime: "audio/webm", ext: "webm", kind: "audio", offset: 0, bytes: [0x1a, 0x45, 0xdf, 0xa3] },
  { mime: "audio/ogg", ext: "ogg", kind: "audio", offset: 0, bytes: [0x4f, 0x67, 0x67, 0x53] },
  { mime: "audio/mp4", ext: "m4a", kind: "audio", offset: 4, bytes: [0x66, 0x74, 0x79, 0x70] },
  { mime: "audio/mpeg", ext: "mp3", kind: "audio", offset: 0, bytes: [0x49, 0x44, 0x33] },
];
/* eslint-enable ts-patterns/no-magic-numbers */

export function sniff(data: Uint8Array): Signature | null {
  return SIGNATURES.find((s) => s.bytes.every((b, i) => data[s.offset + i] === b)) ?? null;
}

/** Valida tipo y tamaño; devuelve la firma detectada. */
export function assertFile(data: Uint8Array, allowed: readonly FileKind[], maxBytes: number): Signature {
  if (data.byteLength === 0) return fail(HTTP.badRequest, "empty_file", "El archivo está vacío.");
  if (data.byteLength > maxBytes) return fail(HTTP.payloadTooLarge, "too_large", "El archivo es demasiado grande.");
  const sig = sniff(data);
  if (!sig || !allowed.includes(sig.kind)) return fail(HTTP.unsupported, "bad_type", "Formato de archivo no permitido.");
  return sig;
}

/** Nombre de fichero aleatorio dentro de la carpeta del usuario. */
export const randomPath = (userId: string, prefix: string, ext: string) =>
  `${userId}/${prefix}-${randomToken(RANDOM_NAME_BYTES)}.${ext}`;

export async function putFile(bucket: Bucket, path: string, data: Uint8Array, contentType: string): Promise<void> {
  if (!useSupabase()) {
    const full = localPath(bucket, path);
    await mkdir(dirname(full), { recursive: true });
    await writeFile(full, data);
    return;
  }
  const res = await fetch(`${env().SUPABASE_URL}/storage/v1/object/${bucket}/${path}`, {
    method: "POST",
    headers: supabaseHeaders({ "Content-Type": contentType, "x-upsert": "false", "Cache-Control": "max-age=31536000" }),
    body: data as Uint8Array<ArrayBuffer>,
  });
  if (!res.ok) throw new Error(`Storage upload ${res.status}: ${await res.text()}`);
}

export async function removeFiles(bucket: Bucket, paths: readonly string[]): Promise<void> {
  if (paths.length === 0) return;
  if (!useSupabase()) {
    await Promise.all(paths.map((p) => rm(localPath(bucket, p), { force: true })));
    return;
  }
  await fetch(`${env().SUPABASE_URL}/storage/v1/object/${bucket}`, {
    method: "DELETE",
    headers: supabaseHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify({ prefixes: paths }),
  });
}

/** URL temporal para un fichero privado (el permiso se comprueba antes de llamar). */
export async function signedUrl(bucket: Bucket, path: string, ttlSecs = SIGNED_TTL_S): Promise<string> {
  if (!useSupabase()) {
    const exp = Math.floor(Date.now() / MS_PER_S) + ttlSecs;
    const sig = hmac(env().APP_SECRET, `file:${bucket}:${path}:${exp}`);
    return `/api/files/${bucket}/${path}?exp=${exp}&sig=${sig}`;
  }
  const res = await fetch(`${env().SUPABASE_URL}/storage/v1/object/sign/${bucket}/${path}`, {
    method: "POST",
    headers: supabaseHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify({ expiresIn: ttlSecs }),
  });
  if (!res.ok) throw new Error(`Storage sign ${res.status}`);
  const { signedURL } = (await res.json()) as { signedURL: string };
  return `${env().SUPABASE_URL}/storage/v1${signedURL}`;
}

/** Base de las URLs públicas del bucket photos. */
export function publicBase(): string {
  return useSupabase() ? `${env().SUPABASE_URL}/storage/v1/object/public/photos/` : "/api/files/photos/";
}

/** Lectura en modo local (para /api/files). */
export async function readLocal(bucket: Bucket, path: string, exp?: string, sig?: string): Promise<Uint8Array> {
  if (!BUCKETS[bucket].public) {
    const valid = exp && sig && Number(exp) > Date.now() / MS_PER_S &&
      safeEqual(hmac(env().APP_SECRET, `file:${bucket}:${path}:${exp}`), sig);
    if (!valid) fail(HTTP.forbidden, "bad_signature", "Enlace caducado.");
  }
  return readFile(localPath(bucket, path));
}

export async function ensureBuckets(): Promise<void> {
  if (!useSupabase()) return;
  await Promise.all(
    (Object.keys(BUCKETS) as Bucket[]).map((id) =>
      fetch(`${env().SUPABASE_URL}/storage/v1/bucket`, {
        method: "POST",
        headers: supabaseHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({ id, name: id, public: BUCKETS[id].public }),
      }),
    ),
  );
}
