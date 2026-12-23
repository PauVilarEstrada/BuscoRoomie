import { tx } from "./tx";
/**
 * Carga y control de Google AdSense.
 *
 * - El script NO se carga hasta que el usuario ha elegido en el banner de cookies.
 * - Si eligió "solo esenciales" pedimos anuncios NO personalizados (npa=1),
 *   que es lo que exige el RGPD si no hay consentimiento publicitario.
 * - Si no hay VITE_ADSENSE_CLIENT configurado, todo queda desactivado y los
 *   huecos se pintan como placeholder (útil en local y mientras Google revisa).
 */

export const AD_CLIENT = (import.meta.env.VITE_ADSENSE_CLIENT as string) || "";

/** Slots (los creas en AdSense → Anuncios → Por unidad de anuncio). */
export const AD_SLOTS = {
  sidebar: (import.meta.env.VITE_ADSENSE_SLOT_SIDEBAR as string) || "",
  banner: (import.meta.env.VITE_ADSENSE_SLOT_BANNER as string) || "",
  feed: (import.meta.env.VITE_ADSENSE_SLOT_FEED as string) || "",
} as const;

export type AdSlotName = keyof typeof AD_SLOTS;

/** En dev servimos anuncios de prueba para no arriesgar la cuenta. */
export const AD_TEST_MODE = import.meta.env.DEV;

export const CONSENT_EVENT = "br-consent-change";

type AdsByGoogle = Array<Record<string, unknown>> & {
  requestNonPersonalizedAds?: number;
  pauseAdRequests?: number;
};

declare global {
  interface Window {
    adsbygoogle?: AdsByGoogle;
  }
}

function readConsent(): "all" | "essential" | null {
  const v = localStorage.getItem("br-consent");
  return v === "all" || v === "essential" ? v : null;
}

export function adsEnabled(): boolean {
  return Boolean(AD_CLIENT) && readConsent() !== null;
}

let loading: Promise<void> | null = null;

/**
 * Inyecta el script de AdSense una sola vez.
 * Resuelve cuando está listo; rechaza si está bloqueado (adblock) o no configurado.
 */
export function loadAdSense(): Promise<void> {
  if (loading) return loading;

  loading = new Promise<void>((resolve, reject) => {
    if (!AD_CLIENT) return reject(new Error(tx("AdSense no configurado")));
    const consent = readConsent();
    if (consent === null) return reject(new Error(tx("Sin consentimiento todavía")));

    // Debe fijarse ANTES de que el script procese la cola.
    window.adsbygoogle = window.adsbygoogle || ([] as unknown as AdsByGoogle);
    if (consent === "essential") window.adsbygoogle.requestNonPersonalizedAds = 1;

    const existing = document.querySelector<HTMLScriptElement>("script[data-adsense]");
    if (existing) return resolve();

    const s = document.createElement("script");
    s.async = true;
    s.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${AD_CLIENT}`;
    s.crossOrigin = "anonymous";
    s.dataset.adsense = "true";
    s.onload = () => resolve();
    s.onerror = () => reject(new Error(tx("AdSense bloqueado o no disponible")));
    document.head.appendChild(s);
  });

  // Si falla, permitimos reintentar en el siguiente cambio de consentimiento.
  loading.catch(() => {
    loading = null;
  });

  return loading;
}

/** Lo llama el banner de cookies tras elegir. */
export function notifyConsentChange() {
  window.dispatchEvent(new Event(CONSENT_EVENT));
}
