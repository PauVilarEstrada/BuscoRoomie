import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import LanguageDetector from "i18next-browser-languagedetector";
import type { BackendModule, ReadCallback } from "i18next";

/**
 * Cada idioma es un chunk propio que se descarga solo cuando hace falta
 * (el idioma del usuario y, si falta alguna clave, el de respaldo).
 */
const LOCALES = import.meta.glob<{ default: Record<string, unknown> }>("../locales/*.json");

const lazyBackend: BackendModule = {
  type: "backend",
  init: () => undefined,
  read(language: string, _namespace: string, callback: ReadCallback) {
    const load = LOCALES[`../locales/${language}.json`];
    if (!load) {
      callback(null, {});
      return;
    }
    void (async () => {
      try {
        callback(null, (await load()).default);
      } catch (err) {
        callback(err as Error, null);
      }
    })();
  },
};

/** Idiomas soportados, en el orden en que se muestran al usuario. */
export const LANGUAGES = [
  { code: "en", name: "English", flag: "🇬🇧" },
  { code: "es", name: "Español", flag: "🇪🇸" },
  { code: "pt", name: "Português", flag: "🇵🇹" },
  { code: "fr", name: "Français", flag: "🇫🇷" },
  { code: "de", name: "Deutsch", flag: "🇩🇪" },
  { code: "ar", name: "العربية", flag: "🇸🇦" },
  { code: "ca", name: "Català", flag: "🏴" },
  { code: "eu", name: "Euskara", flag: "🏴" },
  { code: "gl", name: "Galego", flag: "🏴" },
  { code: "zh", name: "中文", flag: "🇨🇳" },
  { code: "it", name: "Italiano", flag: "🇮🇹" },
] as const;

/** Idiomas que se escriben de derecha a izquierda. */
export const RTL_LANGS = ["ar"];

/** Aplica dirección del texto (RTL para árabe) y el atributo lang del <html>. */
export function applyDirection(lng: string | undefined) {
  if (!lng) return;
  const rtl = RTL_LANGS.includes(lng.split("-")[0]);
  document.documentElement.dir = rtl ? "rtl" : "ltr";
  document.documentElement.lang = lng;
}

/** Se resuelve cuando el idioma inicial está cargado (main.tsx espera antes de pintar). */
export const i18nReady = i18n
  .use(lazyBackend)
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    fallbackLng: "en", // el idioma principal es el inglés
    supportedLngs: LANGUAGES.map((l) => l.code),
    nonExplicitSupportedLngs: true, // es-ES → es, zh-CN → zh
    interpolation: { escapeValue: false },
    react: { useSuspense: false },
    detection: {
      order: ["localStorage", "navigator"],
      caches: ["localStorage"],
      lookupLocalStorage: "br-lang",
    },
  });

// Con el backend perezoso el idioma no se conoce hasta que termina init().
i18n.on("languageChanged", applyDirection);
void (async () => {
  await i18nReady;
  applyDirection(i18n.resolvedLanguage ?? i18n.language);
})();

export default i18n;
