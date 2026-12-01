import { api, rpc } from "../lib/api";

export interface ListingStatus {
  available: boolean;
  hidden_reason: "found" | "expired" | "manual" | null;
  confirmed_at: string;
  confirm_requested_at: string | null;
  expires_at: string | null;
  next_check_at: string;
}

/** Estado de caducidad del anuncio propio (null si no hay anuncio). */
export const getListingStatus = () => rpc<ListingStatus | null>("listing_status").catch(() => null);

/** «Sí, sigue disponible». */
export const confirmListing = () => rpc<{ available: boolean }>("confirm_listing");

export interface ZonePrice { avg_price: number | null; samples: number }

/** Media de la zona y tamaño de la muestra (para la alerta de precio anómalo). */
export async function getZonePrice(zone: string): Promise<ZonePrice | null> {
  if (!zone.trim()) return null;
  const rows = await rpc<ZonePrice[] | ZonePrice>("zone_price_stats", { p_zone: zone }).catch(() => null);
  return Array.isArray(rows) ? rows[0] ?? null : rows;
}

/** Precio sospechosamente bajo: menos del 60 % de la media con una muestra fiable. */
export const ANOMALY_RATIO = 0.6;
export const MIN_SAMPLES = 5;
export const isPriceAnomalous = (price: number, z: ZonePrice | null) =>
  Boolean(z?.avg_price && z.samples >= MIN_SAMPLES && price < z.avg_price * ANOMALY_RATIO);

export const pauseProfile = (paused: boolean, until: string | null = null) =>
  api.post<{ paused_at: string | null; paused_until: string | null }>("/profile/pause", { paused, until });

export interface QuickReply { id: string; body: string }
export const listQuickReplies = async () => (await api.get<{ replies: QuickReply[] }>("/quick-replies")).replies;
export const addQuickReply = (body: string) => api.post<QuickReply>("/quick-replies", { body });
export const deleteQuickReply = (id: string) => api.del(`/quick-replies/${id}`);
