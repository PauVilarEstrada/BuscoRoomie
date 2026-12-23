/**
 * Motor del chatbot de soporte.
 *
 * NO usa inteligencia artificial ni llamadas de pago: lee un .txt de preguntas
 * y respuestas (public/faq/qa.<idioma>.txt), busca la pregunta más parecida a la
 * del usuario y devuelve su respuesta. Si nada se parece lo suficiente, devuelve
 * null y el widget contesta con un mensaje amable derivando al correo de soporte.
 *
 * Coste: 0 €. Todo ocurre en el navegador.
 */

/* ------------------------------------------------------------------ */
/* Tipos                                                               */
/* ------------------------------------------------------------------ */

export interface QaEntry {
  id: string;
  /** Todas las formas de preguntar lo mismo. */
  questions: string[];
  /** Palabras clave sueltas que refuerzan la coincidencia. */
  keywords: string[];
  answer: string;
  /** Tokens precalculados de las preguntas + keywords (para no recalcular). */
  tokens: Set<string>;
  /** Bigramas de caracteres precalculados. */
  grams: Set<string>;
}

export interface QaMatch {
  entry: QaEntry;
  /** 0 a 1. */
  score: number;
}

export interface BotAnswer {
  /** Texto que muestra el bot. */
  text: string;
  /** true si viene de la base de conocimiento; false si es el "no lo sé". */
  found: boolean;
  /** Id de la entrada usada (para estadísticas). */
  id?: string;
  /** Preguntas relacionadas que puede pulsar el usuario. */
  suggestions: { id: string; question: string }[];
}

/* ------------------------------------------------------------------ */
/* Normalización de texto                                              */
/* ------------------------------------------------------------------ */

/** Palabras vacías de los 5 idiomas soportados (es, ca, en, fr, it); no aportan significado. */
const STOPWORDS = new Set([
  // castellano / catalán
  "el", "la", "los", "las", "un", "una", "unos", "unas", "de", "del", "al", "a", "ante",
  "con", "sin", "por", "para", "en", "y", "e", "o", "u", "que", "qué", "como", "cómo",
  "cual", "cuál", "cuando", "cuándo", "donde", "dónde", "quien", "quién", "es", "son", "ser", "estar",
  "esta", "este", "esto", "esa", "ese", "eso", "mi", "mis", "tu", "tus", "su", "sus",
  "me", "te", "se", "lo", "le", "les", "nos", "yo", "tu", "el", "ella", "hay", "hace",
  "puedo", "puede", "pueden", "si", "sí", "no", "muy", "mas", "más", "pero", "porque",
  "els", "les", "amb", "per", "què", "com", "meu", "meva", "teu", "està", "són",
  "pot", "puc", "puguis", "tinc", "tens", "vull", "vols", "hi", "ha", "mateix", "quan", "on", "qui", "quin", "quina",
  "del", "dels", "als", "uns", "unes", "aquest", "aquesta", "això", "ens", "em", "et", "li", "ho", "si", "sí",
  // inglés
  "the", "a", "an", "of", "to", "in", "on", "at", "for", "with", "without", "and",
  "or", "is", "are", "am", "be", "been", "was", "were", "do", "does", "did", "can",
  "could", "would", "should", "will", "shall", "have", "has", "had", "i", "you",
  "he", "she", "it", "we", "they", "my", "your", "his", "her", "its", "our", "their",
  "what", "which", "who", "whom", "how", "when", "where", "why", "there", "here",
  "this", "that", "these", "those", "not", "but", "if", "so", "as", "from", "by",
  // francés
  "le", "la", "les", "un", "une", "des", "du", "de", "et", "ou", "est", "sont",
  "je", "tu", "il", "elle", "nous", "vous", "ils", "mon", "ma", "mes", "ton",
  "quoi", "comment", "quand", "où", "pourquoi", "pour", "avec", "sans", "dans",
  "puis", "peux", "peut", "ne", "pas", "que", "qui", "au", "aux", "sur", "ce", "cet", "cette", "ces",
  "suis", "sois", "veux", "dois", "fait", "faire", "mes", "tes", "ses", "notre", "votre", "leur",
  // alemán
  "der", "die", "das", "den", "dem", "des", "ein", "eine", "einen", "einem",
  "und", "oder", "ist", "sind", "war", "ich", "du", "er", "sie", "es", "wir",
  "ihr", "mein", "dein", "sein", "wie", "was", "wann", "wo", "warum", "für",
  "mit", "ohne", "von", "zu", "auf", "in", "kann", "nicht", "auch",
  // italiano
  "il", "lo", "la", "i", "gli", "le", "un", "uno", "una", "di", "da", "del",
  "e", "o", "è", "sono", "io", "tu", "lui", "lei", "noi", "voi", "loro",
  "che", "come", "quando", "dove", "perché", "per", "con", "senza", "non",
  "posso", "può", "mio", "mia", "tuo", "tua", "al", "alla", "allo", "ai", "agli", "alle", "nel", "nella",
  "nei", "nelle", "sul", "sulla", "dei", "delle", "ho", "hai", "ha", "hanno", "devo", "voglio", "cosa", "qual", "quale",
  // árabe (partículas frecuentes)
  "من", "في", "على", "الى", "إلى", "عن", "مع", "هل", "ما", "ماذا", "كيف",
  "متى", "اين", "أين", "هذا", "هذه", "ذلك", "التي", "الذي", "و", "او", "أو",
]);

/** Quita acentos, pasa a minúsculas y deja solo letras, números y espacios. */
export function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "") // acentos latinos
    .replace(/[¿?¡!.,;:()"'`´«»\-_/\\[\]{}]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Divide en palabras útiles (quita vacías y palabras de 1 letra). */
export function tokenize(text: string): string[] {
  return normalize(text)
    .split(" ")
    .filter((w) => w.length > 1 && !STOPWORDS.has(w));
}

/**
 * Bigramas de caracteres. Sirven para tolerar erratas y variaciones
 * ("suscripcion" vs "subscripcion") y para idiomas sin espacios (chino).
 */
function bigrams(text: string): Set<string> {
  const clean = normalize(text).replace(/ /g, "");
  const out = new Set<string>();
  for (let i = 0; i < clean.length - 1; i++) out.add(clean.slice(i, i + 2));
  return out;
}

/** Coeficiente de Sørensen–Dice entre dos conjuntos (0 a 1). */
function dice(a: Set<string>, b: Set<string>): number {
  if (!a.size || !b.size) return 0;
  let common = 0;
  for (const g of a) if (b.has(g)) common++;
  return (2 * common) / (a.size + b.size);
}

/* ------------------------------------------------------------------ */
/* Parseo del .txt                                                     */
/* ------------------------------------------------------------------ */

/**
 * Formato del archivo:
 *   [id]
 *   P: pregunta
 *   P: otra forma de preguntarlo
 *   K: palabra, clave
 *   R: respuesta que puede
 *   ocupar varias líneas
 */
export function parseQaFile(raw: string): QaEntry[] {
  const entries: QaEntry[] = [];
  let cur: { id: string; questions: string[]; keywords: string[]; answer: string[] } | null = null;

  const flush = () => {
    if (!cur) return;
    const answer = cur.answer.join("\n").trim();
    if (!cur.questions.length || !answer) { cur = null; return; }
    const blob = [...cur.questions, ...cur.keywords].join(" ");
    entries.push({
      id: cur.id,
      questions: cur.questions,
      keywords: cur.keywords,
      answer,
      tokens: new Set(tokenize(blob)),
      grams: bigrams(blob),
    });
    cur = null;
  };

  let inAnswer = false;

  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();

    if (trimmed.startsWith("#")) continue;                    // comentario

    const idMatch = /^\[([^\]]+)\]$/.exec(trimmed);
    if (idMatch) {
      flush();
      cur = { id: idMatch[1], questions: [], keywords: [], answer: [] };
      inAnswer = false;
      continue;
    }

    if (!cur) continue;

    if (/^[PQ]:\s?/i.test(trimmed)) {
      cur.questions.push(trimmed.replace(/^[PQ]:\s?/i, "").trim());
      inAnswer = false;
      continue;
    }
    if (/^K:\s?/i.test(trimmed)) {
      cur.keywords.push(...trimmed.replace(/^K:\s?/i, "").split(",").map((k) => k.trim()).filter(Boolean));
      inAnswer = false;
      continue;
    }
    if (/^[RA]:\s?/i.test(trimmed)) {
      cur.answer.push(trimmed.replace(/^[RA]:\s?/i, "").trim());
      inAnswer = true;
      continue;
    }
    // Continuación de una respuesta multilínea
    if (inAnswer && trimmed) cur.answer.push(trimmed);
    else if (inAnswer && !trimmed) cur.answer.push("");
  }
  flush();
  return entries;
}

/* ------------------------------------------------------------------ */
/* Carga del archivo (con caché en memoria)                            */
/* ------------------------------------------------------------------ */

const cache = new Map<string, QaEntry[]>();

/** Idiomas con archivo propio (los 5 de la app). Cualquier otro cae en inglés. */
export const QA_LANGS = ["es", "ca", "en", "fr", "it"] as const;
const AVAILABLE = new Set<string>(QA_LANGS);

export function resolveQaLang(lang: string): string {
  const base = (lang || "en").split("-")[0].toLowerCase();
  return AVAILABLE.has(base) ? base : "en";
}

/** `email` sustituye a {{email}} en las respuestas (correo de contacto del sitio). */
export async function loadQa(lang: string, email = ""): Promise<QaEntry[]> {
  const file = resolveQaLang(lang);
  const hit = cache.get(file);
  if (hit) return hit;

  try {
    const res = await fetch(`/faq/qa.${file}.txt`, { cache: "force-cache" });
    if (!res.ok) throw new Error(String(res.status));
    const entries = parseQaFile((await res.text()).split("{{email}}").join(email));
    cache.set(file, entries);
    return entries;
  } catch {
    if (file !== "en") return loadQa("en", email);
    cache.set(file, []);
    return [];
  }
}

/* ------------------------------------------------------------------ */
/* Búsqueda de la pregunta más parecida                                */
/* ------------------------------------------------------------------ */

/**
 * Puntúa una entrada frente a la pregunta del usuario combinando:
 *  - solape de palabras significativas, ponderado por rareza (IDF)
 *  - similitud de bigramas de caracteres (tolera erratas y chino/árabe)
 *  - mejor similitud con una pregunta concreta (no con el conjunto)
 */
function scoreEntry(
  entry: QaEntry,
  qTokens: string[],
  qGrams: Set<string>,
  idf: Map<string, number>,
  maxIdf: number,
): number {
  // 1) Solape de tokens ponderado por IDF
  let matched = 0;
  let total = 0;
  let exactHits = 0; // palabras que coinciden literalmente
  for (const tok of qTokens) {
    /*
     * Una palabra que no aparece en NINGUNA entrada ("mundial", "pizza") es la
     * señal más fuerte de que la pregunta va de otro tema. Por eso pesa el
     * máximo, no el mínimo: así arrastra la puntuación hacia abajo.
     */
    const w = idf.get(tok) ?? maxIdf;
    total += w;
    if (entry.tokens.has(tok)) { matched += w; exactHits++; }
    else {
      // coincidencia parcial: prefijo de 4+ letras (plurales, conjugaciones)
      for (const t of entry.tokens) {
        if (tok.length >= 4 && (t.startsWith(tok.slice(0, 4)) || tok.startsWith(t.slice(0, 4)))) {
          matched += w * 0.5;
          break;
        }
      }
    }
  }
  const tokenScore = total > 0 ? matched / total : 0;

  // 2) Similitud global de bigramas
  const gramScore = dice(qGrams, entry.grams);

  // 3) Mejor similitud frente a una pregunta individual
  let bestQuestion = 0;
  for (const q of entry.questions) {
    const s = dice(qGrams, bigrams(q));
    if (s > bestQuestion) bestQuestion = s;
  }

  const base = tokenScore * 0.55 + bestQuestion * 0.3 + gramScore * 0.15;

  /*
   * Penalización por coincidencias escasas.
   *
   * Sin esto, una pregunta fuera de tema con una sola palabra en común
   * ("¿quién ganó el mundial?" comparte "gano" con "¿qué gano invitando?")
   * puntúa lo bastante alto como para colar una respuesta absurda.
   * Exigimos al menos dos palabras literales para dar la máxima confianza.
   */
  const confidence = exactHits >= 2 ? 1 : exactHits === 1 ? 0.78 : 0.45;
  return base * confidence;
}

/** Calcula la rareza de cada palabra en la base (las raras discriminan más). */
function buildIdf(entries: QaEntry[]): Map<string, number> {
  const df = new Map<string, number>();
  for (const e of entries) for (const t of e.tokens) df.set(t, (df.get(t) ?? 0) + 1);
  const n = entries.length || 1;
  const idf = new Map<string, number>();
  for (const [t, c] of df) idf.set(t, Math.log(1 + n / c));
  return idf;
}

const idfCache = new WeakMap<QaEntry[], Map<string, number>>();

/** Devuelve las mejores coincidencias ordenadas de mayor a menor. */
export function search(entries: QaEntry[], question: string, limit = 4): QaMatch[] {
  if (!entries.length) return [];
  let idf = idfCache.get(entries);
  if (!idf) { idf = buildIdf(entries); idfCache.set(entries, idf); }
  const maxIdf = Math.max(1, ...idf.values());

  const qTokens = tokenize(question);
  const qGrams = bigrams(question);
  if (!qTokens.length && qGrams.size < 2) return [];

  return entries
    .map((entry) => ({ entry, score: scoreEntry(entry, qTokens, qGrams, idf!, maxIdf) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}

/** Por debajo de este parecido, el bot admite que no lo sabe. */
export const CONFIDENCE_THRESHOLD = 0.34;
/** Por encima de esto, además ofrecemos preguntas relacionadas. */
const SUGGEST_THRESHOLD = 0.18;

/**
 * Respuesta completa del bot para una pregunta.
 * `fallback` es el texto amable de "no tengo esa información", traducido.
 */
export function answer(entries: QaEntry[], question: string, fallback: string): BotAnswer {
  const results = search(entries, question, 5);
  const best = results[0];

  const suggestions = results
    .slice(best && best.score >= CONFIDENCE_THRESHOLD ? 1 : 0)
    .filter((r) => r.score >= SUGGEST_THRESHOLD)
    .slice(0, 3)
    .map((r) => ({ id: r.entry.id, question: r.entry.questions[0] }));

  if (!best || best.score < CONFIDENCE_THRESHOLD) {
    return { text: fallback, found: false, suggestions };
  }
  return { text: best.entry.answer, found: true, id: best.entry.id, suggestions };
}

/** Entradas destacadas para mostrar como sugerencias al abrir el chat. */
export function starterQuestions(entries: QaEntry[], ids: string[]): { id: string; question: string }[] {
  const byId = new Map(entries.map((e) => [e.id, e]));
  return ids
    .map((id) => byId.get(id))
    .filter((e): e is QaEntry => Boolean(e))
    .map((e) => ({ id: e.id, question: e.questions[0] }));
}

/** Busca una entrada concreta por id (para las sugerencias pulsables). */
export function byId(entries: QaEntry[], id: string): QaEntry | null {
  return entries.find((e) => e.id === id) ?? null;
}
