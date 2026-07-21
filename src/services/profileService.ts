import { supabase } from "../lib/supabase";
import { compressImage } from "../lib/imageCompression";
import { averageHash } from "../lib/imageHash";
import type { Profile, Role } from "../types/db";

const FULL_SELECT =
  "*, seeker_profiles(*), provider_profiles(*), group_profiles(*), photos(*)";

export async function fetchMyProfile(): Promise<Profile | null> {
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return null;
  const { data } = await supabase
    .from("profiles")
    .select(FULL_SELECT)
    .eq("id", auth.user.id)
    .maybeSingle();
  return (data as Profile) ?? null;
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
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) throw new Error("No hay sesión");
  const { error } = await supabase
    .from("profiles")
    .upsert({ id: auth.user.id, ...base });
  if (error) throw error;
}

export async function saveRole(role: Role, roleData: Record<string, unknown>) {
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) throw new Error("No hay sesión");
  const table =
    role === "room_seeker" ? "seeker_profiles"
    : role === "room_provider" ? "provider_profiles"
    : "group_profiles";
  const { error } = await supabase
    .from(table)
    .upsert({ profile_id: auth.user.id, ...roleData });
  if (error) throw error;
  const { error: e2 } = await supabase
    .from("profiles")
    .update({ role })
    .eq("id", auth.user.id);
  if (e2) throw e2;
}

export async function uploadPhotos(files: File[], kind: "person" | "flat") {
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) throw new Error("No hay sesión");
  const uid = auth.user.id;
  for (let i = 0; i < files.length; i++) {
    const ahash = await averageHash(files[i]); // hash perceptual antifraude
    const file = await compressImage(files[i]); // comprime antes de subir
    const ext = file.name.split(".").pop() ?? "jpg";
    const path = `${uid}/${kind}-${Date.now()}-${i}.${ext}`;
    const { error } = await supabase.storage.from("photos").upload(path, file);
    if (error) throw error;
    const { error: e2 } = await supabase
      .from("photos")
      .insert({ profile_id: uid, kind, storage_path: path, position: i, ahash });
    if (e2) throw e2;
    // Moderación automática (best-effort; requiere desplegar la Edge Function)
    void supabase.functions.invoke("moderate-image", { body: { path } }).catch(() => {});
  }
}

/** ¿Esta imagen ya está subida en otra cuenta? (posible foto robada). */
export async function isDuplicatePhoto(file: File): Promise<boolean> {
  const h = await averageHash(file);
  if (!h) return false;
  const { data } = await supabase.rpc("photo_is_duplicate", { p_hash: h });
  return Boolean(data);
}

export function photoUrl(storagePath: string): string {
  return supabase.storage.from("photos").getPublicUrl(storagePath).data.publicUrl;
}

/**
 * "Cambiar situación": borra los datos del rol anterior (fotos del piso
 * incluidas) y deja el perfil base intacto. El usuario vuelve al onboarding
 * de rol. Aviso previo obligatorio en la UI.
 */
export async function resetRole() {
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) throw new Error("No hay sesión");
  const uid = auth.user.id;
  await supabase.from("seeker_profiles").delete().eq("profile_id", uid);
  await supabase.from("provider_profiles").delete().eq("profile_id", uid);
  await supabase.from("group_profiles").delete().eq("profile_id", uid);
  await supabase.from("photos").delete().eq("profile_id", uid).eq("kind", "flat");
  await supabase.from("profiles").update({ role: null }).eq("id", uid);
}

/** Añade fotos respetando el límite (la BD también lo valida). */
export async function addPhotos(files: File[], kind: "person" | "flat", existing: number) {
  const max = kind === "person" ? 5 : 10;
  const allowed = files.slice(0, Math.max(0, max - existing));
  await uploadPhotos(allowed, kind);
}

export async function deletePhoto(photo: { id: string; storage_path: string }) {
  await supabase.storage.from("photos").remove([photo.storage_path]);
  const { error } = await supabase.from("photos").delete().eq("id", photo.id);
  if (error) throw error;
}

/** Marca una foto personal como foto de perfil (avatar). */
export async function setAvatar(photoId: string) {
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) throw new Error("No hay sesión");
  await supabase
    .from("photos")
    .update({ is_avatar: false })
    .eq("profile_id", auth.user.id)
    .eq("kind", "person");
  const { error } = await supabase.from("photos").update({ is_avatar: true }).eq("id", photoId);
  if (error) throw error;
}

/** Borrado completo de cuenta (RGPD): fotos del Storage + usuario de auth. */
export async function deleteAccount() {
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) throw new Error("No hay sesión");
  const { data: photos } = await supabase
    .from("photos")
    .select("storage_path")
    .eq("profile_id", auth.user.id);
  const paths = (photos ?? []).map((p: { storage_path: string }) => p.storage_path);
  if (paths.length) await supabase.storage.from("photos").remove(paths);
  const { error } = await supabase.rpc("delete_my_account");
  if (error) throw error;
  await supabase.auth.signOut();
}

export async function updateProfileFields(fields: Partial<Profile>) {
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) throw new Error("No hay sesión");
  const { error } = await supabase.from("profiles").update(fields).eq("id", auth.user.id);
  if (error) throw error;
}

/** Sube el documento de identidad (bucket privado) y solicita verificación. */
export async function requestIdVerification(file: File) {
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) throw new Error("No hay sesión");
  const f = file.type.startsWith("image/") ? await compressImage(file) : file;
  const path = `${auth.user.id}/id-${Date.now()}-${f.name}`;
  const { error } = await supabase.storage.from("documents").upload(path, f);
  if (error) throw error;
  const { error: e2 } = await supabase.rpc("request_id_verification", { p_doc: path });
  if (e2) throw e2;
}

/** Próximo 08:00 (hora local). Al activar No molestar se apaga solo a esa hora. */
function next8am(): Date {
  const d = new Date();
  d.setHours(8, 0, 0, 0);
  if (d <= new Date()) d.setDate(d.getDate() + 1);
  return d;
}

/**
 * Modo No molestar: el usuario lo activa y se desactiva solo a las 8:00.
 * También puede desactivarlo a mano en cualquier momento.
 */
export async function setDnd(on: boolean) {
  await updateProfileFields({ dnd: false, dnd_until: on ? next8am().toISOString() : null });
}

/** ¿Están silenciadas las notificaciones ahora mismo? */
export function isDndActive(p?: { dnd?: boolean; dnd_until?: string | null } | null): boolean {
  if (!p) return false;
  if (p.dnd) return true;
  return Boolean(p.dnd_until && new Date(p.dnd_until) > new Date());
}
