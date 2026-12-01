import { rpc, rpcSafe } from "../lib/api";
import type { MiniProfile } from "./chatService";

// ---------------- Invitaciones (referidos) ----------------
export async function getReferralCode(): Promise<string> {
  return rpc<string>("my_referral_code");
}

export async function applyReferral(code: string) {
  await rpcSafe("apply_referral", { p_code: code });
}

export interface BoostState {
  active_until: string | null;
  used_today: boolean;
  bonus_boosts: number;
  referrals: number;
}

export async function getBoostState(): Promise<BoostState | null> {
  return rpc<BoostState>("get_boost_state").catch(() => null);
}

// ---------------- Buscar en pareja o con amigos ----------------
export type SquadKind = "couple" | "friends";

export interface MySquad {
  id: string;
  kind: SquadKind;
  owner_id: string;
  capacity: number;
  members: MiniProfile[];
}

export async function getMySquad(): Promise<MySquad | null> {
  return rpc<MySquad | null>("my_squad").catch(() => null);
}

/** Crea (si hace falta) el grupo y devuelve el enlace de invitación para compartir. */
export async function createSquadInvite(kind: SquadKind): Promise<string> {
  const token = await rpc<string>("create_squad_invite", { p_kind: kind });
  return `${window.location.origin}/pair/${token}`;
}

export interface SquadInviteInfo {
  kind: SquadKind;
  from: MiniProfile;
  members: number;
  capacity: number;
}

export async function getSquadInvite(token: string): Promise<SquadInviteInfo | null> {
  return rpc<SquadInviteInfo | null>("squad_invite_info", { p_token: token }).catch(() => null);
}

export async function acceptSquad(token: string): Promise<string> {
  return rpc<string>("accept_squad", { p_token: token });
}

export async function leaveSquad() {
  await rpc("leave_squad");
}
