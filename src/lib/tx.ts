import i18n from "./i18n";

/**
 * Traducción de textos de interfaz cuyo origen es el castellano.
 *
 *   tx("Guardar")                        → "Desar" en catalán, "Save" en inglés…
 *   tx("Hasta el {{v0}}", { v0: fecha }) → con variables
 *
 * Las traducciones viven en src/locales/ui/<idioma>.json con el texto en
 * castellano como clave (legible y fácil de revisar). Si falta una:
 * catalán → castellano; francés, italiano e inglés → inglés → castellano.
 */
const FALLBACK: Record<string, string[]> = { ca: ["es"], en: ["es"] };
const DEFAULT_FALLBACK = ["en", "es"];

// Marcadores de variables: "{{v0}}" sí; "{v0}" no.
// https://regex101.com/?flavor=javascript&regex=%5C%7B%5C%7B(%5Cw%2B)%5C%7D%5C%7D&flags=g&testString=Hasta%20el%20%7B%7Bv0%7D%7D
const VARS = /\{\{(\w+)\}\}/g;

function lookup(lng: string, text: string): string | undefined {
  if (lng === "es") return text;
  const v = i18n.getResource(lng, "ui", text, { keySeparator: false }) as unknown;
  return typeof v === "string" && v ? v : undefined;
}

export function tx(text: string, vars?: Record<string, unknown>): string {
  const lng = (i18n.resolvedLanguage ?? i18n.language ?? "es").split("-")[0] ?? "es";
  const chain = [lng, ...(FALLBACK[lng] ?? DEFAULT_FALLBACK)];
  const translated = chain.reduce<string | undefined>((found, l) => found ?? lookup(l, text), undefined) ?? text;
  return vars ? translated.replace(VARS, (_, name: string) => String(vars[name] ?? "")) : translated;
}
