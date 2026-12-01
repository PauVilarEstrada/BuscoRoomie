import { api, rpcSafe } from "../lib/api";

export interface Visit {
  id: string;
  match_id: string;
  proposer_id: string;
  scheduled_at: string;
  note: string | null;
  status: "pending" | "accepted" | "declined";
}

export async function getVisits(matchId: string): Promise<Visit[]> {
  const { visits } = await api.get<{ visits: Visit[] }>(`/conversations/${matchId}/visits`);
  return visits;
}

export async function proposeVisit(matchId: string, when: string, note: string) {
  const { error } = await rpcSafe("propose_visit", { p_match: matchId, p_when: new Date(when).toISOString(), p_note: note || null });
  if (error) throw error;
}

export async function respondVisit(id: string, status: "accepted" | "declined") {
  await rpcSafe("respond_visit", { p_visit: id, p_status: status });
}
