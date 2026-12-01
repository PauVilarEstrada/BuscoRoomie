import { api } from "../lib/api";
import type { Profile } from "../types/db";

export async function getFavoriteIds(): Promise<Set<string>> {
  const { ids } = await api.get<{ ids: string[] }>("/favorites/ids");
  return new Set(ids);
}

export async function addFavorite(targetId: string) {
  await api.put(`/favorites/${targetId}`);
}

export async function removeFavorite(targetId: string) {
  await api.del(`/favorites/${targetId}`);
}

export async function listFavorites(): Promise<Profile[]> {
  const { profiles } = await api.get<{ profiles: Profile[] }>("/favorites");
  return profiles;
}

/** Reportar un perfil (denuncia independiente del bloqueo del chat). */
export async function reportProfile(targetId: string, reason: string, details: string) {
  await api.post("/reports", { reported_id: targetId, reason, details });
}
