import { supabase } from "../lib/supabase";

export interface SavedSearch {
  id: string;
  name: string;
  mode: "feed" | "map";
  filters: Record<string, unknown>;
  alerts: boolean;
  created_at: string;
}

export async function listSavedSearches(): Promise<SavedSearch[]> {
  const { data } = await supabase
    .from("saved_searches")
    .select("*")
    .order("created_at", { ascending: false });
  return (data as SavedSearch[]) ?? [];
}

export async function saveSearch(
  name: string,
  mode: "feed" | "map",
  filters: Record<string, unknown>,
  alerts = true
) {
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) throw new Error("No hay sesión");
  const { error } = await supabase
    .from("saved_searches")
    .insert({ user_id: auth.user.id, name, mode, filters, alerts });
  if (error) throw error;
}

export async function toggleAlerts(id: string, alerts: boolean) {
  await supabase.from("saved_searches").update({ alerts }).eq("id", id);
}

export async function deleteSearch(id: string) {
  await supabase.from("saved_searches").delete().eq("id", id);
}
