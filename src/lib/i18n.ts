import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import LanguageDetector from "i18next-browser-languagedetector";
import en from "../locales/en.json";
import es from "../locales/es.json";
import fr from "../locales/fr.json";
import de from "../locales/de.json";
import ar from "../locales/ar.json";
import ca from "../locales/ca.json";
import zh from "../locales/zh.json";
import it from "../locales/it.json";
import eu from "../locales/eu.json";
import gl from "../locales/gl.json";
import pt from "../locales/pt.json";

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
export function applyDirection(lng: string) {
  const rtl = RTL_LANGS.includes(lng.split("-")[0]);
  document.documentElement.dir = rtl ? "rtl" : "ltr";
  document.documentElement.lang = lng;
}

i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources: {
      en: { translation: en },
      es: { translation: es },
      fr: { translation: fr },
      de: { translation: de },
      ar: { translation: ar },
      ca: { translation: ca },
      zh: { translation: zh },
      it: { translation: it },
      eu: { translation: eu },
      gl: { translation: gl },
      pt: { translation: pt },
    },
    fallbackLng: "en", // el idioma principal es el inglés
    supportedLngs: LANGUAGES.map((l) => l.code),
    nonExplicitSupportedLngs: true, // es-ES → es, zh-CN → zh
    interpolation: { escapeValue: false },
    detection: {
      order: ["localStorage", "navigator"],
      caches: ["localStorage"],
      lookupLocalStorage: "br-lang",
    },
  });

applyDirection(i18n.language);
i18n.on("languageChanged", applyDirection);

export default i18n;
