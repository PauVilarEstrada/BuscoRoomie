import { supabase } from "../lib/supabase";

// ---------- Estadísticas del anunciante ----------
export interface ProviderStats { views: number; likes: number; matches: number }

export async function getProviderStats(): Promise<ProviderStats> {
  const { data } = await supabase.rpc("provider_stats");
  return (data as ProviderStats) ?? { views: 0, likes: 0, matches: 0 };
}

/** Registra una visita a un anuncio (con throttle en memoria por sesión). */
const viewed = new Set<string>();
export function registerView(providerId: string) {
  if (viewed.has(providerId)) return;
  viewed.add(providerId);
  void supabase.rpc("register_view", { p_provider: providerId });
}

// ---------- Passport ----------
export interface PassportState { left: number; city: string | null; paying: boolean }

export async function getPassport(): Promise<PassportState> {
  const { data } = await supabase.rpc("get_passport");
  return (data as PassportState) ?? { left: 0, city: null, paying: false };
}

export async function usePassport(city: string): Promise<boolean> {
  const { data } = await supabase.rpc("use_passport", { p_city: city });
  return Boolean(data);
}

export async function clearPassport() {
  await supabase.rpc("clear_passport");
}

// ---------- Boost (solo planes de pago, 1 al día) ----------
export interface BoostState { paying: boolean; active_until: string | null; used_today: boolean }

export async function getBoostState(): Promise<BoostState> {
  const { data } = await supabase.rpc("get_boost_state");
  return (data as BoostState) ?? { paying: false, active_until: null, used_today: false };
}

/** Lanzado cuando el boost no está permitido (plan gratuito o ya usado hoy). */
export class BoostNotAllowedError extends Error {}

export async function activateBoost(): Promise<string> {
  const { data, error } = await supabase.rpc("activate_boost");
  if (error) throw new BoostNotAllowedError(error.message);
  return data as string;
}

// ---------- Insignias ----------
export interface Badges { verified: boolean; active: boolean; well_rated: boolean; popular: boolean }

export async function getBadges(userId: string): Promise<Badges> {
  const { data } = await supabase.rpc("profile_badges", { uid: userId });
  return (data as Badges) ?? { verified: false, active: false, well_rated: false, popular: false };
}

/** Tiempo medio de respuesta en horas (null si no hay datos). */
export async function getResponseTime(userId: string): Promise<number | null> {
  const { data } = await supabase.rpc("response_time_hours", { uid: userId });
  return (data as number | null) ?? null;
}

/** Precio medio de una zona (para comparar el anuncio con el mercado). */
export async function getZoneAvgPrice(zone: string): Promise<number | null> {
  if (!zone.trim()) return null;
  const { data } = await supabase.rpc("zone_avg_price", { p_zone: zone });
  return (data as number | null) ?? null;
}
