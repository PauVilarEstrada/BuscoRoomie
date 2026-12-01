import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  AD_CLIENT,
  AD_SLOTS,
  AD_TEST_MODE,
  CONSENT_EVENT,
  adsEnabled,
  loadAdSense,
  type AdSlotName,
} from "../../lib/ads";

type Props = {
  /** Qué unidad de anuncio usar. Ver AD_SLOTS en lib/ads.ts */
  slot?: AdSlotName;
  /** "auto" (responsive), "vertical" (skyscraper lateral), "horizontal" (banner). */
  format?: "auto" | "vertical" | "horizontal" | "fluid";
  className?: string;
};

/**
 * Hueco de anuncio. Pinta un placeholder discreto mientras no haya
 * AdSense configurado o consentimiento, y el anuncio real cuando los hay.
 */
export default function AdSlot({ slot = "banner", format = "auto", className = "" }: Props) {
  const { t } = useTranslation();
  const ref = useRef<HTMLModElement>(null);
  const pushed = useRef(false);
  const [ready, setReady] = useState(() => adsEnabled());

  const slotId = AD_SLOTS[slot];

  // Reaccionar a la elección del banner de cookies sin recargar la página.
  useEffect(() => {
    const onChange = () => setReady(adsEnabled());
    window.addEventListener(CONSENT_EVENT, onChange);
    return () => window.removeEventListener(CONSENT_EVENT, onChange);
  }, []);

  useEffect(() => {
    if (!ready || !slotId || pushed.current) return;
    const el = ref.current;
    if (!el) return;

    let cancelled = false;

    void loadAdSense()
      .then(() => {
        if (cancelled || pushed.current) return;
        // Evita el error "All ins elements already have ads" en StrictMode.
        if (el.getAttribute("data-adsbygoogle-status")) return;
        // Evita "availableWidth=0" cuando el contenedor aún no tiene ancho.
        if (el.offsetWidth === 0) return;
        pushed.current = true;
        window.adsbygoogle?.push({});
      })
      .catch(() => {
        /* adblock o sin configurar: se queda el placeholder */
      });

    return () => {
      cancelled = true;
    };
  }, [ready, slotId]);

  const placeholder = (
    <div
      className={`flex items-center justify-center rounded-xl border border-dashed border-zinc-300 bg-zinc-100/50 text-xs uppercase tracking-widest text-zinc-400 dark:border-zinc-700 dark:bg-zinc-900/50 dark:text-zinc-600 ${className}`}
      aria-label={t("common.ad")}
    >
      {t("common.ad")}
    </div>
  );

  // Sin AdSense configurado no se pinta nada (ni huecos vacíos).
  if (!AD_CLIENT || !slotId) return null;

  return (
    <div className={`relative overflow-hidden ${className}`} aria-label={t("common.ad")}>
      {!ready && placeholder}
      {ready && (
        <ins
          ref={ref}
          className="adsbygoogle block h-full w-full"
          style={{ display: "block" }}
          data-ad-client={AD_CLIENT}
          data-ad-slot={slotId}
          data-ad-format={format}
          data-full-width-responsive={format === "auto" ? "true" : "false"}
          {...(AD_TEST_MODE ? { "data-adtest": "on" } : {})}
        />
      )}
    </div>
  );
}
