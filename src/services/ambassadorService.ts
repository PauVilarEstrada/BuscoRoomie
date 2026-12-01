import { api } from "../lib/api";

export interface AmbassadorApplication {
  university: string; motivation: string; instagram: string | null;
  status: "pending" | "approved" | "rejected"; created_at: string; reviewed_at: string | null;
}
export interface AmbassadorState { application: AmbassadorApplication | null; referral_code: string | null; referrals: number }

export const getAmbassadorState = () => api.get<AmbassadorState>("/ambassadors/me");
export const applyAmbassador = (input: { university: string; motivation: string; instagram: string | null }) =>
  api.post("/ambassadors", input);
