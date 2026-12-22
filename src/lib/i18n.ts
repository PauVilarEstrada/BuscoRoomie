import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import LanguageDetector from "i18next-browser-languagedetector";
import type { BackendModule, ReadCallback } from "i18next";
import { SITE } from "./site";

/**
 * Cada idioma es un chunk propio que se descarga solo cuando hace falta
 * (el idioma del usuario y, si falta alguna clave, el de respaldo).
 */
const LOCALES = import.meta.glob<{ default: Record<string, unknown> }>(["../locales/*.json", "../locales/ui/*.json"]);

const lazyBackend: BackendModule = {
  type: "backend",
  init: () => undefined,
  read(language: string, namespace: string, callback: ReadCallback) {
    const load = LOCALES[namespace === "ui" ? `../locales/ui/${language}.json` : `../locales/${language}.json`];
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
  { code: "es", name: "Castellano", flag: "🇪🇸" },
  { code: "ca", name: "Català", flag: "🏴" },
  { code: "en", name: "English", flag: "🇬🇧" },
  { code: "fr", name: "Français", flag: "🇫🇷" },
  { code: "it", name: "Italiano", flag: "🇮🇹" },
] as const;

/** Atributo lang del <html> (lectores de pantalla, corrector, traductores). */
export function applyDirection(lng: string | undefined) {
  if (!lng) return;
  document.documentElement.lang = lng;
}

/** Se resuelve cuando el idioma inicial está cargado (main.tsx espera antes de pintar). */
export const i18nReady = i18n
  .use(lazyBackend)
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    // Catalán → castellano; el resto → inglés (los textos de origen están en castellano)
    fallbackLng: { ca: ["es"], es: [], default: ["en"] },
    ns: ["translation", "ui"],
    defaultNS: "translation",
    supportedLngs: LANGUAGES.map((l) => l.code),
    nonExplicitSupportedLngs: true, // es-ES → es, ca-ES → ca
    interpolation: { escapeValue: false, defaultVariables: { email: SITE.email } },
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
