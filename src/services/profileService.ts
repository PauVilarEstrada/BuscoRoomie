import { api, photoUrl as buildPhotoUrl, rpc, upload } from "../lib/api";
import { compressImage } from "../lib/imageCompression";
import { averageHash } from "../lib/imageHash";
import type { Profile, Role } from "../types/db";

const MAX_PERSON_PHOTOS = 5;
const MAX_FLAT_PHOTOS = 10;
const EIGHT_AM = 8;

export async function fetchMyProfile(): Promise<Profile | null> {
  const { profile } = await api.get<{ profile: Profile | null }>("/profile/me");
  return profile;
}

export async function fetchProfile(id: string): Promise<Profile | null> {
  const { profile } = await api.get<{ profile: Profile | null }>(`/profiles/${id}`);
  return profile;
}

export async function saveBaseProfile(base: {
  name: string;
  last_name: string | null;
  birth_date: string;
  location: string;
  gender: string;
  occupation: string;
  bio: string;
}) {
  await api.put("/profile/base", base);
}

export async function saveRole(role: Role, roleData: Record<string, unknown>) {
  await api.put("/profile/role", { role, data: roleData });
}

/** Actualiza solo los datos del rol actual (preferencias). */
export async function updateRoleData(data: Record<string, unknown>) {
  await api.patch("/profile/role", { data });
}

/** Sube fotos comprimidas, de una en una (la BD valida el límite). */
export async function uploadPhotos(files: File[], kind: "person" | "flat") {
  await files.reduce<Promise<void>>(async (prev, original) => {
    await prev;
    const ahash = await averageHash(original); // hash perceptual antifraude
    const file = await compressImage(original);
    await upload("/photos", file, { kind, ahash }, file.name);
  }, Promise.resolve());
}

/** ¿Esta imagen ya está subida en otra cuenta? (posible foto robada). */
export async function isDuplicatePhoto(file: File): Promise<boolean> {
  const h = await averageHash(file);
  if (!h) return false;
  return Boolean(await rpc("photo_is_duplicate", { p_hash: h }).catch(() => false));
}

export function photoUrl(storagePath: string): string {
  return buildPhotoUrl(storagePath);
}

/**
 * "Cambiar situación": borra los datos del rol anterior (fotos del piso
 * incluidas) y deja el perfil base intacto.
 */
export async function resetRole() {
  await api.post("/profile/reset-role");
}

/** Añade fotos respetando el límite. */
export async function addPhotos(files: File[], kind: "person" | "flat", existing: number) {
  const max = kind === "person" ? MAX_PERSON_PHOTOS : MAX_FLAT_PHOTOS;
  await uploadPhotos(files.slice(0, Math.max(0, max - existing)), kind);
}

export async function deletePhoto(photo: { id: string; storage_path?: string }) {
  await api.del(`/photos/${photo.id}`);
}

/** Marca una foto personal como foto de perfil (avatar). */
export async function setAvatar(photoId: string) {
  await api.post(`/photos/${photoId}/avatar`);
}

/** Borrado completo de cuenta (RGPD). Requiere la contraseña. */
export async function deleteAccount(password: string) {
  await api.del("/account", { password });
}

export async function updateProfileFields(fields: Partial<Profile>) {
  await api.patch("/profile", fields);
}

/** Sube el documento de identidad (bucket privado) y solicita verificación. */
export async function requestIdVerification(file: File) {
  const f = file.type.startsWith("image/") ? await compressImage(file) : file;
  await upload("/id-verification", f, {}, f.name);
}

/** Próximo 08:00 (hora local). */
function next8am(): Date {
  const d = new Date();
  d.setHours(EIGHT_AM, 0, 0, 0);
  if (d <= new Date()) d.setDate(d.getDate() + 1);
  return d;
}

/** Modo No molestar: se desactiva solo a las 8:00. */
export async function setDnd(on: boolean) {
  await updateProfileFields({ dnd: false, dnd_until: on ? next8am().toISOString() : null });
}

/** ¿Están silenciadas las notificaciones ahora mismo? */
export function isDndActive(p?: { dnd?: boolean; dnd_until?: string | null } | null): boolean {
  if (!p) return false;
  if (p.dnd) return true;
  return Boolean(p.dnd_until && new Date(p.dnd_until) > new Date());
}
