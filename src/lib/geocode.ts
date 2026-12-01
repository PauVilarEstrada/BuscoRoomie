import { api } from "./api";

/**
 * Geocodificación limitada a España a través de nuestra API, que consulta
 * OpenStreetMap (Nominatim) desde el servidor y guarda el resultado en caché.
 * Así el navegador del usuario no contacta con terceros.
 */
export async function geocode(query: string): Promise<{ lat: number; lng: number } | null> {
  const res = await api.get<{ result: { lat: number; lng: number } | null }>(`/geocode?q=${encodeURIComponent(query)}`).catch(() => null);
  return res?.result ?? null;
}
