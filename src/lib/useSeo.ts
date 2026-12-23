import { useEffect } from "react";
import { SITE } from "./site";

interface Seo {
  /** Título de la pestaña y de los resultados de búsqueda (≤ 60 caracteres). */
  title: string;
  /** Descripción para buscadores y redes (≤ 160 caracteres). */
  description: string;
  /** Ruta canónica (p. ej. "/contacto"). */
  path?: string;
  /** No indexar (páginas privadas o de utilidad). */
  noindex?: boolean;
}

const LOCALE: Record<string, string> = { es: "es_ES", ca: "ca_ES", en: "en_GB", fr: "fr_FR", it: "it_IT" };

function setMeta(selector: string, attr: "name" | "property", key: string, content: string) {
  let el = document.head.querySelector<HTMLMetaElement>(selector);
  if (!el) {
    el = document.createElement("meta");
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute("content", content);
}

/** Título, descripción, canonical y vista previa de cada pantalla pública, en el idioma activo. */
export function useSeo({ title, description, path, noindex }: Seo) {
  useEffect(() => {
    const full = title.includes(SITE.name) ? title : `${title} · ${SITE.name}`;
    document.title = full;
    setMeta('meta[name="description"]', "name", "description", description);
    setMeta('meta[property="og:title"]', "property", "og:title", full);
    setMeta('meta[property="og:description"]', "property", "og:description", description);
    setMeta('meta[name="twitter:title"]', "name", "twitter:title", full);
    setMeta('meta[name="twitter:description"]', "name", "twitter:description", description);
    setMeta('meta[name="robots"]', "name", "robots", noindex ? "noindex, nofollow" : "index, follow");
    const lang = document.documentElement.lang.split("-")[0] ?? "es";
    setMeta('meta[property="og:locale"]', "property", "og:locale", LOCALE[lang] ?? "es_ES");
    const href = `${SITE.url || window.location.origin}${path ?? window.location.pathname}`;
    let link = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!link) {
      link = document.createElement("link");
      link.rel = "canonical";
      document.head.appendChild(link);
    }
    link.href = href;
    setMeta('meta[property="og:url"]', "property", "og:url", href);
  }, [title, description, path, noindex]);
}
