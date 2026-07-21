import { supabase } from "../lib/supabase";

/**
 * Analítica propia (sin terceros): registra conexiones para el mapa del panel
 * y eventos/clicks para las métricas de uso.
 */

/** Registra una conexión (una vez por sesión de navegador). */
export async function recordLogin() {
  if (sessionStorage.getItem("br-login-logged")) return;
  sessionStorage.setItem("br-login-logged", "1");
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return;

  // Ciudad declarada del perfil como referencia; coordenadas si el usuario
  // ya concedió permiso de ubicación (nunca la pedimos solo para esto).
  const { data: prof } = await supabase.from("profiles").select("location").eq("id", auth.user.id).maybeSingle();
  const base = { user_id: auth.user.id, city: (prof as { location?: string } | null)?.location ?? null, country: "ES" };

  const insert = (extra: Record<string, unknown> = {}) =>
    supabase.from("login_events").insert({ ...base, ...extra });

  if (navigator.permissions?.query) {
    try {
      const p = await navigator.permissions.query({ name: "geolocation" as PermissionName });
      if (p.state === "granted") {
        navigator.geolocation.getCurrentPosition(
          (pos) => void insert({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
          () => void insert()
        );
        return;
      }
    } catch { /* sin permisos API */ }
  }
  void insert();
}

/** Registra un evento/click de la app (para las métricas del panel). */
export function trackEvent(type: string, target?: string) {
  void supabase.auth.getUser().then(({ data }) => {
    if (!data.user) return;
    void supabase.from("app_events").insert({ user_id: data.user.id, type, target: target ?? null });
  });
}
