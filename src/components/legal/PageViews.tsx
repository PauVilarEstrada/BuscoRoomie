import { useEffect } from "react";
import { useLocation } from "react-router";
import { getConsent } from "./CookieBanner";

/**
 * Analítica propia de visitas: solo la ruta pública, el sitio de procedencia y
 * el idioma. Sin cookies, sin identificadores y sin IP. No cuenta las pantallas
 * de la app con sesión, ni si el usuario eligió "Solo necesarias" o su navegador
 * envía No rastrear / Global Privacy Control.
 */
export default function PageViews() {
  const { pathname } = useLocation();
  useEffect(() => {
    const nav = navigator as Navigator & { globalPrivacyControl?: boolean };
    if (getConsent() === "essential" || nav.doNotTrack === "1" || nav.globalPrivacyControl) return;
    if (pathname.startsWith("/app") || pathname.startsWith("/admin") || pathname.startsWith("/auth/reset")) return;
    const body = JSON.stringify({ path: pathname, referrer: document.referrer, lang: document.documentElement.lang });
    // sendBeacon no bloquea la navegación; si no existe, fetch con keepalive.
    if (!navigator.sendBeacon?.("/api/hit", new Blob([body], { type: "application/json" }))) {
      void fetch("/api/hit", { method: "POST", body, headers: { "Content-Type": "application/json" }, keepalive: true }).catch(() => undefined);
    }
  }, [pathname]);
  return null;
}
