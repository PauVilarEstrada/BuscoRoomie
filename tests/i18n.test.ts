/**
 * Traducciones: los 5 idiomas tienen las mismas claves, no hay textos de
 * interfaz escritos a mano sin pasar por tx() y todos los textos tx() están
 * traducidos (con las mismas variables y etiquetas) en catalán, inglés,
 * francés e italiano.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { scanAll, usedKeys } from "../scripts/i18n-scan.js";

const LANGS = ["es", "ca", "en", "fr", "it"] as const;
const UI_LANGS = ["ca", "en", "fr", "it"] as const;
/**
 * Textos que pueden coincidir con el castellano (marcas, nombres propios,
 * siglas y, en catalán, palabras que se escriben igual: «Editar», «Perfil»…).
 * Si se supera, probablemente se han copiado textos sin traducir.
 */
const MAX_IDENTICAL: Record<(typeof UI_LANGS)[number], number> = { ca: 130, en: 60, fr: 50, it: 60 };
// Variables {{v0}} y etiquetas <0>…</0> que deben conservarse al traducir.
// https://regex101.com/?flavor=javascript&regex=%5C%7B%5C%7B%5Cw%2B%5C%7D%5C%7D%7C%3C%5C%2F%3F%5Cd%2B%3E&flags=g&testString=Hola%20%7B%7Bv0%7D%7D%20%3C0%3Eaqu%C3%AD%3C%2F0%3E
const PLACEHOLDERS = /\{\{\w+\}\}|<\/?\d+>/g;

const read = (path: string) => JSON.parse(readFileSync(join(process.cwd(), "src", "locales", path), "utf8")) as Record<string, unknown>;

function flatten(obj: Record<string, unknown>, prefix = ""): Record<string, string> {
  return Object.entries(obj).reduce<Record<string, string>>((acc, [k, v]) => (
    v && typeof v === "object"
      ? { ...acc, ...flatten(v as Record<string, unknown>, `${prefix}${k}.`) }
      : { ...acc, [`${prefix}${k}`]: String(v) }
  ), {});
}

const marks = (s: string) => (s.match(PLACEHOLDERS) ?? []).sort();

describe("traducciones", () => {
  it("los 5 idiomas tienen exactamente las mismas claves", () => {
    const sets = LANGS.map((l) => Object.keys(flatten(read(`${l}.json`))).sort());
    sets.forEach((keys, i) => expect(keys, `claves de ${LANGS[i]}`).toEqual(sets[0]));
  });

  it("las traducciones conservan variables y etiquetas", () => {
    const es = flatten(read("es.json"));
    LANGS.forEach((l) => {
      const other = flatten(read(`${l}.json`));
      const broken = Object.keys(es).filter((k) => JSON.stringify(marks(es[k] ?? "")) !== JSON.stringify(marks(other[k] ?? "")));
      expect(broken, `variables distintas en ${l}`).toEqual([]);
    });
  });

  it("no hay textos de interfaz escritos a mano fuera de tx()", () => {
    const found = scanAll().map((f) => `${f.file.replace(process.cwd(), "")}:${f.line} ${f.text}`);
    expect(found, "Envuélvelos con: npx tsx scripts/i18n-scan.ts --write").toEqual([]);
  });

  it("todos los textos tx() están traducidos en ca, en, fr e it (y no sobran)", () => {
    const keys = usedKeys();
    UI_LANGS.forEach((l) => {
      const ui = read(`ui/${l}.json`) as Record<string, string>;
      expect(keys.filter((k) => !ui[k]), `sin traducir en ${l}`).toEqual([]);
      expect(Object.keys(ui).filter((k) => !keys.includes(k)), `traducciones que ya no se usan en ${l}`).toEqual([]);
      expect(keys.filter((k) => JSON.stringify(marks(k)) !== JSON.stringify(marks(ui[k] ?? ""))), `variables distintas en ${l}`).toEqual([]);
      const identical = keys.filter((k) => ui[k] === k);
      expect(identical.length, `demasiados textos sin traducir (idénticos al castellano) en ${l}`).toBeLessThanOrEqual(MAX_IDENTICAL[l]);
    });
  });
});
