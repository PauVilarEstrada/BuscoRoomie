import { rpcSafe } from "../lib/api";

// ---------- Referidos ----------
export async function getReferralCode(): Promise<string> {
  const { data } = await rpcSafe("my_referral_code");
  return (data as string) ?? "";
}

export async function applyReferral(code: string) {
  await rpcSafe("apply_referral", { p_code: code });
}

// ---------- Modo pareja ----------
export interface Partner { couple_id: string; partner_id: string; partner_name: string }

export async function getPartner(): Promise<Partner | null> {
  const { data } = await rpcSafe("my_partner");
  return (data as Partner) ?? null;
}

export async function createCoupleInvite(): Promise<string> {
  const { data, error } = await rpcSafe("create_couple_invite");
  if (error) throw error;
  return `${window.location.origin}/pair/${data as string}`;
}

export async function acceptCouple(token: string): Promise<string> {
  const { data, error } = await rpcSafe("accept_couple", { p_token: token });
  if (error) throw error;
  return data as string;
}

export async function breakCouple() {
  await rpcSafe("break_couple");
}
