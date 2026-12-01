import { api } from "../lib/api";

export interface SavedSearch {
  id: string;
  name: string;
  mode: "feed" | "map";
  filters: Record<string, unknown>;
  alerts: boolean;
  created_at: string;
}

export async function listSavedSearches(): Promise<SavedSearch[]> {
  const { searches } = await api.get<{ searches: SavedSearch[] }>("/saved-searches");
  return searches;
}

export async function saveSearch(name: string, mode: "feed" | "map", filters: Record<string, unknown>, alerts = true) {
  await api.post("/saved-searches", { name, mode, filters, alerts });
}

export async function toggleAlerts(id: string, alerts: boolean) {
  await api.patch(`/saved-searches/${id}`, { alerts });
}

export async function deleteSearch(id: string) {
  await api.del(`/saved-searches/${id}`);
}
