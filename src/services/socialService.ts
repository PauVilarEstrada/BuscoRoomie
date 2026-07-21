import { supabase } from "../lib/supabase";

// ---------- Referidos ----------
export async function getReferralCode(): Promise<string> {
  const { data } = await supabase.rpc("my_referral_code");
  return (data as string) ?? "";
}

export async function applyReferral(code: string) {
  await supabase.rpc("apply_referral", { p_code: code });
}

// ---------- Modo pareja ----------
export interface Partner { couple_id: string; partner_id: string; partner_name: string }

export async function getPartner(): Promise<Partner | null> {
  const { data } = await supabase.rpc("my_partner");
  return (data as Partner) ?? null;
}

export async function createCoupleInvite(): Promise<string> {
  const { data, error } = await supabase.rpc("create_couple_invite");
  if (error) throw error;
  return `${window.location.origin}/pair/${data as string}`;
}

export async function acceptCouple(token: string): Promise<string> {
  const { data, error } = await supabase.rpc("accept_couple", { p_token: token });
  if (error) throw error;
  return data as string;
}

export async function breakCouple() {
  await supabase.rpc("break_couple");
}
