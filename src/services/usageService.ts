import { rpcSafe } from "../lib/api";
import type { Usage, Profile } from "../types/db";
import { AD_CLIENT } from "../lib/ads";

const FALLBACK: Usage = {
  plan: "free", ads: false,
  likes_limit: 10, likes_used: 0, likes_left: 10,
  chats_limit: 3, chats_used: 0, chats_left: 3,
  supers_limit: 1, supers_used: 0, supers_left: 1,
  reset_at: new Date().toISOString(),
};

/** Uso y límites del día en una sola llamada. */
export async function getUsage(): Promise<Usage> {
  const { data, error } = await rpcSafe("get_usage");
  if (error || !data) return FALLBACK;
  // Los anuncios solo aparecen cuando AdSense está configurado.
  return { ...(data as Usage), ads: Boolean(AD_CLIENT) && (data as Usage).ads };
}

export interface WhoLikedResult {
  plan: "free" | "plus" | "pro";
  count: number;
  profiles: (Profile & { is_super: boolean; liked_at: string })[];
}

/** Quién te ha dado like (identidad solo para Plus/Pro). */
export async function whoLikedMe(): Promise<WhoLikedResult> {
  const { data, error } = await rpcSafe("who_liked_me");
  if (error || !data) return { plan: "free", count: 0, profiles: [] };
  return data as WhoLikedResult;
}
