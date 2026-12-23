/**
 * Base de conocimiento del chatbot de soporte: volumen, coherencia entre los
 * 5 idiomas, ausencia de menciones a planes de pago que no existen y calidad
 * de la búsqueda (cada pregunta devuelve su respuesta; lo ajeno, no).
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { answer, parseQaFile, QA_LANGS, resolveQaLang, type QaEntry } from "../src/lib/faqBot";

const MIN_QUESTIONS = 1000;
/** Mínimo de preguntas que deben devolver su propia entrada en primer lugar. */
const MIN_SELF_RECALL = 0.98;
/** Máximo de consultas ajenas al producto que pueden recibir respuesta. */
const MAX_OFF_TOPIC_HITS = 1;
const EMAIL = "soporte@example.test";

const load = (lang: string): QaEntry[] =>
  parseQaFile(readFileSync(join(__dirname, "..", "public", "faq", `qa.${lang}.txt`), "utf8").split("{{email}}").join(EMAIL));

const KB = Object.fromEntries(QA_LANGS.map((l) => [l, load(l)])) as Record<(typeof QA_LANGS)[number], QaEntry[]>;
const questionCount = (es: QaEntry[]) => es.reduce((n, e) => n + e.questions.length, 0);

describe("chatbot: base de conocimiento", () => {
  it("resolveQaLang usa los 5 idiomas y cae en inglés con el resto", () => {
    for (const l of QA_LANGS) expect(resolveQaLang(l)).toBe(l);
    expect(resolveQaLang("fr-CA")).toBe("fr");
    expect(resolveQaLang("de")).toBe("en");
  });

  it.each(QA_LANGS)("%s tiene al menos 1000 preguntas", (lang) => {
    expect(questionCount(KB[lang])).toBeGreaterThanOrEqual(MIN_QUESTIONS);
  });

  it.each(QA_LANGS)("%s no repite ids y todas las entradas tienen pregunta y respuesta", (lang) => {
    const ids = KB[lang].map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const e of KB[lang]) {
      expect(e.questions.length, `${lang}/${e.id} sin preguntas`).toBeGreaterThan(0);
      expect(e.answer.length, `${lang}/${e.id} respuesta vacía`).toBeGreaterThan(20);
    }
  });

  it.each(QA_LANGS)("%s tiene los mismos ids que el castellano", (lang) => {
    expect(KB[lang].map((e) => e.id)).toEqual(KB.es.map((e) => e.id));
  });

  it.each(QA_LANGS)("%s usa el correo de contacto y no guarda marcas sin sustituir", (lang) => {
    const contact = KB[lang].find((e) => e.id === "contacto");
    expect(contact?.answer).toContain(EMAIL);
    for (const e of KB[lang]) expect(e.answer, `${lang}/${e.id}`).not.toContain("{{");
  });

  it.each(QA_LANGS)("%s no menciona planes de pago inexistentes", (lang) => {
    // Lite / Plus / Pro, "plan premium", suscripción de pago…: Convivo es gratis.
    // https://regex101.com/ — ej.: "plan Plus" coincide, "pro" dentro de "profil" no.
    const paid = /\b(plan(es)?|piano|piani|offre|oferta)\s+(lite|plus|pro)\b|\bpremium\b.*\b(eur|€)\b/i;
    for (const e of KB[lang]) {
      for (const q of e.questions) {
        // Solo se admiten en preguntas que desmienten su existencia.
        if (paid.test(q)) expect(e.id, `${lang}/${e.id}: «${q}»`).toBe("es-gratis");
      }
      expect(e.answer, `${lang}/${e.id}`).not.toMatch(/\b(Lite|Plus|Pro)\b\s*(plan|piano|abonnement|subscri)/i);
    }
  });

  it.each(QA_LANGS)("%s: cada pregunta recupera su entrada en primer lugar", (lang) => {
    let ok = 0;
    let total = 0;
    const misses: string[] = [];
    for (const e of KB[lang]) {
      for (const q of e.questions) {
        total++;
        const hit = answer(KB[lang], q, "FALLBACK");
        // Se acepta otra entrada con la misma pregunta exacta (frases tipo «Hola»).
        const sameQuestion = KB[lang].some((o) => o.id === hit.id && o.questions.includes(q));
        if (hit.id === e.id || sameQuestion) ok++;
        else misses.push(`${e.id} ← «${q}» → ${hit.id ?? "sin respuesta"}`);
      }
    }
    const recall = ok / total;
    expect(recall, `fallos en ${lang}:\n${misses.slice(0, 25).join("\n")}`).toBeGreaterThanOrEqual(MIN_SELF_RECALL);
  });

  it("es: las consultas ajenas al producto no reciben respuesta inventada", () => {
    const offTopic = [
      "¿quién ganó el mundial de fútbol?",
      "receta de paella valenciana",
      "cuánto mide el monte everest",
      "qué tiempo hará mañana en Londres",
      "cómo se calcula la raíz cuadrada",
      "capital de Australia",
    ];
    const hits = offTopic.filter((q) => answer(KB.es, q, "FALLBACK").found);
    expect(hits.length).toBeLessThanOrEqual(MAX_OFF_TOPIC_HITS);
  });

  it("responde con la entrada correcta a preguntas reales redactadas a mano", () => {
    const cases: [(typeof QA_LANGS)[number], string, string][] = [
      ["es", "¿cuánto cuesta usar la app?", "es-gratis"],
      ["es", "se me ha olvidado la contraseña", "recuperar-contrasena"],
      ["es", "cómo instalo la app en el iPhone", "hay-app-movil"],
      ["en", "how do I delete my account", "borrar-cuenta"],
      ["en", "is it safe to meet someone from the app", "seguridad-quedadas"],
      ["ca", "com puc recuperar la contrasenya", "recuperar-contrasena"],
      ["fr", "comment supprimer mon compte", "borrar-cuenta"],
      ["it", "come cambio la lingua dell'app", "idiomas"],
    ];
    for (const [lang, q, id] of cases) {
      const hit = answer(KB[lang], q, "FALLBACK");
      expect(hit.id, `${lang}: «${q}»`).toBe(id);
    }
  });
});
