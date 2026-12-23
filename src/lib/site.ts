/**
 * Datos públicos del sitio y del titular. Se configuran con variables de
 * entorno de Vercel (VITE_*) para que no haya que tocar el código:
 *
 *   VITE_LEGAL_NAME     Nombre o razón social del titular
 *   VITE_LEGAL_ID       NIF/CIF
 *   VITE_LEGAL_ADDRESS  Domicilio (calle, CP, ciudad)
 *   VITE_CONTACT_EMAIL  Correo de contacto y de derechos RGPD
 *   VITE_SITE_URL       URL definitiva (p. ej. https://convivo.app)
 *
 * Si falta algún dato, el Aviso legal lo muestra como pendiente (ver docs/ARRANQUE.md §7.2).
 */
const env = import.meta.env as Record<string, string | undefined>;

export const SITE = {
  name: "Convivo",
  email: env.VITE_CONTACT_EMAIL || "pvilardev@gmail.com",
  holder: env.VITE_LEGAL_NAME || "",
  holderId: env.VITE_LEGAL_ID || "",
  address: env.VITE_LEGAL_ADDRESS || "",
  url: (env.VITE_SITE_URL || "").replace(/\/$/, ""), // eslint-disable-line ts-patterns/require-regex-example -- quita la barra final de la URL
} as const;

/** Slugs de /legal/:doc (los alias de otros idiomas redirigen al canónico). */
export const LEGAL_SLUGS = ["notice", "privacy", "cookies", "terms"] as const;
export type LegalSlug = (typeof LEGAL_SLUGS)[number];

export const LEGAL_ALIASES: Record<string, LegalSlug> = {
  "aviso-legal": "notice", "avis-legal": "notice", "legal-notice": "notice", "mentions-legales": "notice", "note-legali": "notice", aviso: "notice",
  privacidad: "privacy", privadesa: "privacy", confidentialite: "privacy", riservatezza: "privacy",
  galetes: "cookies", "cookies.html": "cookies",
  terminos: "terms", condiciones: "terms", condicions: "terms", conditions: "terms", termes: "terms", condizioni: "terms", termini: "terms",
  "privacidad.html": "privacy",
};
