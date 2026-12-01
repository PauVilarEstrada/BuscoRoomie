import { api } from "../lib/api";

/**
 * Analítica propia (sin terceros): registra conexiones para el mapa del panel
 * y eventos de uso para las métricas.
 */
const LOGIN_FLAG = "cv-login-logged";

/** Registra una conexión (una vez por sesión de navegador). */
export async function recordLogin(city?: string | null) {
  if (sessionStorage.getItem(LOGIN_FLAG)) return;
  sessionStorage.setItem(LOGIN_FLAG, "1");
  const send = (extra: { lat?: number; lng?: number } = {}) => void api.post("/events/login", { city: city ?? null, ...extra }).catch(() => undefined);

  // Coordenadas solo si el usuario ya concedió el permiso (nunca lo pedimos para esto).
  const state = await navigator.permissions?.query({ name: "geolocation" as PermissionName }).catch(() => null);
  if (state?.state !== "granted") {
    send();
    return;
  }
  navigator.geolocation.getCurrentPosition(
    (pos) => send({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
    () => send(),
  );
}

/** Registra un evento de uso (para las métricas del panel). */
export function trackEvent(type: string, target?: string) {
  void api.post("/events", { type, target: target ?? null }).catch(() => undefined);
}
