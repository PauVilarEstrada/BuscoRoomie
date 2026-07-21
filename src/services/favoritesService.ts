import { supabase } from "../lib/supabase";
import type { Profile } from "../types/db";

export async function getFavoriteIds(): Promise<Set<string>> {
  const { data } = await supabase.from("favorites").select("target_id");
  return new Set((data ?? []).map((r: { target_id: string }) => r.target_id));
}

export async function addFavorite(targetId: string) {
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return;
  await supabase.from("favorites").upsert({ user_id: auth.user.id, target_id: targetId });
}

export async function removeFavorite(targetId: string) {
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return;
  await supabase.from("favorites").delete().eq("user_id", auth.user.id).eq("target_id", targetId);
}

export async function listFavorites(): Promise<Profile[]> {
  const { data } = await supabase
    .from("favorites")
    .select("target:profiles!favorites_target_id_fkey(*, seeker_profiles(*), provider_profiles(*), group_profiles(*), photos(*))")
    .order("created_at", { ascending: false });
  return ((data ?? []) as unknown as { target: Profile }[]).map((r) => r.target).filter(Boolean);
}

/** Reportar un perfil (denuncia independiente del bloqueo del chat). */
export async function reportProfile(targetId: string, reason: string, details: string) {
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) throw new Error("No hay sesión");
  const { error } = await supabase.from("reports").insert({
    reporter_id: auth.user.id,
    reported_id: targetId,
    reason,
    details: details.trim() || null,
  });
  if (error) throw error;
}
