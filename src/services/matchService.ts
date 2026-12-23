import { tx } from "../lib/tx";
import { api, ApiError, rpc } from "../lib/api";
import { one, ageFrom } from "../types/db";
import type { Profile, GenderPref, Match } from "../types/db";

/* ============================================================
 * ALGORITMO DE ROOMMATCH v2 (inspirado en Tinder)
 * ============================================================
 * Dos etapas, como Tinder:
 *
 * 1) FILTROS DUROS (elegibilidad):
 *    - Roles compatibles (seeker↔provider, grupos↔grupos/seekers).
 *    - Precio dentro de presupuesto (en ambas direcciones).
 *    - Solape de zonas.
 *    - Conflictos irreconciliables: fumador con quien no acepta
 *      fumadores, mascota con quien no acepta mascotas, edad u
 *      ocupación fuera de los filtros del anunciante.
 *    - Exclusiones: yo, ya swipeados, bloqueados, baneados.
 *
 * 2) ORDENACIÓN PONDERADA por afinidad (lo que pediste: que los
 *    patrones de los formularios pesen — fumadores con fumadores,
 *    mascoteros con mascoteros, estudiantes con estudiantes...):
 *
 *      gender    0.65  sexo preferido (mandato del spec)
 *      sliders   0.12  orden + vida social + horarios parecidos
 *      habits    0.10  fumador↔fumador, mascotas↔pet-friendly
 *      social    0.06  misma ocupación y edad cercana
 *      budget    0.04  encaje holgado de presupuesto
 *      fresh     0.02  usuarios activos recientemente
 *      quality   0.01  perfil completo (bio + fotos)
 *
 *    CLAVE: si tu preferencia de sexo es "indiferente", su 65%
 *    se reparte proporcionalmente entre el resto → los patrones
 *    de convivencia pasan a dominar la ordenación por completo.
 *    Además hay un jitter aleatorio pequeño para variar el mazo.
 * ============================================================ */

const W = {
  gender: 0.65,
  sliders: 0.12,
  habits: 0.1,
  social: 0.06,
  budget: 0.04,
  fresh: 0.02,
  quality: 0.01,
};
const AFFINITY_TOTAL = W.sliders + W.habits + W.social + W.budget + W.fresh + W.quality; // 0.35


export interface ScoredCandidate {
  profile: Profile;
  score: number;
}

// ---------- lectura homogénea de los formularios por rol ----------

function roleData(p: Profile) {
  return {
    seeker: one(p.seeker_profiles),
    provider: one(p.provider_profiles),
    group: one(p.group_profiles),
  };
}

interface Habits {
  tidiness: number;
  social: number;
  schedule: number | null;
  smoker: boolean;
  /** true = tiene mascota o necesita que las acepten */
  hasOrNeedsPet: boolean;
  /** true = acepta convivir con mascotas */
  acceptsPets: boolean;
  /** true = acepta convivir con fumadores */
  acceptsSmokers: boolean;
}

function habitsOf(p: Profile): Habits | null {
  const d = roleData(p);
  if (d.seeker) {
    return {
      tidiness: d.seeker.tidiness, social: d.seeker.social_life, schedule: d.seeker.schedule,
      smoker: d.seeker.smoker,
      hasOrNeedsPet: d.seeker.accepts_pets, // "necesito que acepten mascotas" = tiene/quiere mascota
      acceptsPets: true,
      acceptsSmokers: true,
    };
  }
  if (d.provider) {
    return {
      tidiness: d.provider.tidiness, social: d.provider.social_life, schedule: d.provider.schedule,
      smoker: false,
      hasOrNeedsPet: false,
      acceptsPets: d.provider.accepts_pets,
      acceptsSmokers: d.provider.accepts_smokers,
    };
  }
  if (d.group) {
    return {
      tidiness: d.group.tidiness, social: d.group.social_life, schedule: null,
      smoker: d.group.smoker,
      hasOrNeedsPet: d.group.has_pet,
      acceptsPets: true,
      acceptsSmokers: true,
    };
  }
  return null;
}

function genderPrefOf(p: Profile): GenderPref {
  const d = roleData(p);
  return d.seeker?.gender_pref ?? d.provider?.gender_pref ?? "indiferente";
}

function zonesOf(p: Profile): string[] {
  const d = roleData(p);
  const zones = d.seeker?.zones ?? d.group?.zones ?? (d.provider ? [d.provider.flat_location] : []);
  return zones.map((z) => z.trim().toLowerCase()).filter(Boolean);
}

function priceOf(p: Profile): number | null {
  return roleData(p).provider?.price ?? null;
}

function budgetOf(p: Profile): number | null {
  const d = roleData(p);
  return d.seeker?.budget_max ?? d.group?.budget_per_person ?? null;
}

// ---------- 1) filtros duros ----------

/** Palabras que no identifican una zona y no deben contar para el solape. */
const ZONE_STOPWORDS = new Set([
  "calle", "carrer", "carrera", "avenida", "avinguda", "plaza", "plaça", "paseo",
  "passeig", "camino", "cami", "de", "del", "la", "el", "los", "las", "y", "en",
  "barrio", "zona", "distrito", "districte", "cerca", "centro", "centre", "n",
]);

/** Descompone una zona en palabras significativas (ciudad, barrio, calle…). */
function zoneTokens(zone: string): string[] {
  return zone
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 3 && !ZONE_STOPWORDS.has(w));
}

/**
 * ¿Se solapan las zonas? Comparamos por PALABRAS, no por la cadena entera, para
 * que "Poblenou, Barcelona" y "Gràcia, Barcelona" se consideren compatibles
 * (misma ciudad). El barrio concreto ya no excluye: puntúa en la afinidad.
 */
function zonesOverlap(a: string[], b: string[]): boolean {
  if (a.length === 0 || b.length === 0) return true; // sin datos -> no filtramos
  const tokensB = new Set(b.flatMap(zoneTokens));
  if (tokensB.size === 0) return true;
  return a.some((za) => zoneTokens(za).some((t) => tokensB.has(t)));
}

function passesHardFilters(me: Profile, cand: Profile, passportCity?: string | null): boolean {
  // Passport: buscar en otra ciudad añade esa zona a las tuyas
  const myZones = passportCity ? [...zonesOf(me), passportCity.trim().toLowerCase()] : zonesOf(me);
  if (!zonesOverlap(myZones, zonesOf(cand))) return false;

  // Precio vs presupuesto, en la dirección que aplique
  const myBudget = budgetOf(me);
  const candPrice = priceOf(cand);
  if (myBudget != null && candPrice != null && candPrice > myBudget) return false;
  const myPrice = priceOf(me);
  const candBudget = budgetOf(cand);
  if (myPrice != null && candBudget != null && myPrice > candBudget) return false;

  const myHabits = habitsOf(me);
  const candHabits = habitsOf(cand);

  // Conflictos irreconciliables (en ambas direcciones):
  if (myHabits && candHabits) {
    if (candHabits.smoker && !myHabits.acceptsSmokers) return false;
    if (myHabits.smoker && !candHabits.acceptsSmokers) return false;
    if (candHabits.hasOrNeedsPet && !myHabits.acceptsPets) return false;
    if (myHabits.hasOrNeedsPet && !candHabits.acceptsPets) return false;
  }

  // Filtros explícitos del anunciante (Ruta 2) sobre el candidato
  const provider = roleData(me).provider;
  if (provider) {
    const age = ageFrom(cand.birth_date);
    if (age < provider.age_min || age > provider.age_max) return false;
    if (provider.occupation_pref?.length && !provider.occupation_pref.includes(cand.occupation)) return false;
  }

  // Deal-breakers DUROS del que busca (Ruta 1/3): filtran del todo
  const myDb = roleData(me).seeker ?? roleData(me).group;
  if (myDb) {
    if (myDb.db_no_smokers && candHabits?.smoker) return false;
    const candProvider = roleData(cand).provider;
    if (myDb.db_pet_friendly && candProvider && !candProvider.accepts_pets) return false;
  }
  return true;
}

// ---------- 2) componentes de afinidad ----------

function genderScore(myPref: GenderPref, cand: Profile): number {
  if (myPref === "hombres") return cand.gender === "hombre" ? 1 : 0;
  return cand.gender === "mujer" ? 1 : 0; // solo se llama si hay preferencia
}

/** Orden, vida social y horarios parecidos (distancia en los sliders 1-5) */
function slidersScore(a: Habits, b: Habits): number {
  const diffs = [Math.abs(a.tidiness - b.tidiness), Math.abs(a.social - b.social)];
  if (a.schedule != null && b.schedule != null) diffs.push(Math.abs(a.schedule - b.schedule));
  return 1 - diffs.reduce((s, d) => s + d, 0) / (diffs.length * 4);
}

/** Patrones de hábitos: fumadores entre fumadores, mascoteros juntos */
function habitsScore(a: Habits, b: Habits): number {
  // Tabaco: coincidir en el hábito puntúa alto; el conflicto real ya se filtró
  const smoke = a.smoker === b.smoker ? 1 : 0.35;
  // Mascotas: si uno tiene/necesita y el otro acepta -> encaje perfecto;
  // dos mascoteros -> perfecto; ninguno con mascota -> neutro-alto
  let pets: number;
  if (a.hasOrNeedsPet && b.hasOrNeedsPet) pets = 1;
  else if (a.hasOrNeedsPet || b.hasOrNeedsPet) pets = 0.9; // el otro acepta (filtrado)
  else pets = 0.75;
  return 0.55 * smoke + 0.45 * pets;
}

/** Afinidad social: misma ocupación (estudiantes con estudiantes...) y edad cercana */
function socialScore(me: Profile, cand: Profile): number {
  const occ = me.occupation === cand.occupation ? 1 : 0.55;
  const ageDiff = Math.abs(ageFrom(me.birth_date) - ageFrom(cand.birth_date));
  const age = 1 - Math.min(ageDiff, 15) / 15;
  return 0.5 * occ + 0.5 * age;
}

function budgetScore(me: Profile, cand: Profile): number {
  const budget = budgetOf(me) ?? budgetOf(cand);
  const price = priceOf(cand) ?? priceOf(me);
  if (budget == null || price == null || budget === 0) return 0.5;
  const ratio = price / budget;
  return ratio <= 0.7 ? 1 : Math.max(0, (1 - ratio) / 0.3);
}

function freshnessScore(cand: Profile): number {
  const ts = cand.last_active_at ?? cand.updated_at;
  const days = (Date.now() - new Date(ts).getTime()) / 86_400_000;
  return Math.exp(-days / 21);
}

function qualityScore(cand: Profile): number {
  const photoCount = cand.photos?.filter((p) => p.kind === "person").length ?? 0;
  return 0.5 * Math.min(photoCount / 3, 1) + 0.5 * (cand.bio.trim().length > 30 ? 1 : 0.4);
}

export function scoreCandidate(me: Profile, cand: Profile): number {
  const myHabits = habitsOf(me);
  const candHabits = habitsOf(cand);

  const affinity =
    W.sliders * (myHabits && candHabits ? slidersScore(myHabits, candHabits) : 0.06) +
    W.habits * (myHabits && candHabits ? habitsScore(myHabits, candHabits) : 0.05) +
    W.social * socialScore(me, cand) +
    W.budget * budgetScore(me, cand) +
    W.fresh * freshnessScore(cand) +
    W.quality * qualityScore(cand);

  const pref = genderPrefOf(me);
  const base =
    pref === "indiferente"
      ? affinity / AFFINITY_TOTAL // sin preferencia de sexo: mandan los patrones de convivencia
      : W.gender * genderScore(pref, cand) + affinity;

  // Boost: los perfiles con boost vigente aparecen primero
  const boosted = cand.boost_until && new Date(cand.boost_until) > new Date() ? 0.5 : 0;
  // LGTBI-friendly: si lo prefieres, esos pisos suman
  const lgbt = (roleData(me).seeker?.lgbt_pref && roleData(cand).provider?.lgbt_friendly) ? 0.12 : 0;

  return base + boosted + lgbt + (Math.random() - 0.5) * 0.04; // jitter
}

/* ============================================================
 * INFORME DE COMPATIBILIDAD (para mostrar en la tarjeta)
 * ============================================================
 * Devuelve un % legible (independiente de la preferencia de sexo,
 * que es una preferencia y no una compatibilidad de convivencia)
 * y una lista de motivos concretos por los que encajáis.
 * ============================================================ */

export interface CompatHighlight {
  key: "budget" | "zone" | "tidiness" | "social" | "schedule" | "smoke" | "pets" | "occupation" | "age";
  label: string;
  strong: boolean; // true = coincidencia fuerte (verde), false = compatible (neutro)
}

export interface CompatReport {
  percent: number;
  highlights: CompatHighlight[];
}

export function compatibility(me: Profile, cand: Profile): CompatReport {
  const a = habitsOf(me);
  const b = habitsOf(cand);

  // % de afinidad de convivencia (sin el factor género): media ponderada 0..1
  const parts: { w: number; v: number }[] = [
    { w: 0.34, v: a && b ? slidersScore(a, b) : 0.5 },
    { w: 0.28, v: a && b ? habitsScore(a, b) : 0.5 },
    { w: 0.20, v: socialScore(me, cand) },
    { w: 0.18, v: budgetScore(me, cand) },
  ];
  const raw = parts.reduce((s, p) => s + p.w * p.v, 0);
  // Reescalado suave para que un encaje razonable no baje de ~55%
  const percent = Math.round(Math.max(0, Math.min(100, 40 + raw * 60)));

  const highlights: CompatHighlight[] = [];

  // Presupuesto encaja
  const budget = budgetOf(me) ?? budgetOf(cand);
  const price = priceOf(cand) ?? priceOf(me);
  if (budget != null && price != null && price <= budget) {
    highlights.push({ key: "budget", label: tx("Encaja en tu presupuesto"), strong: price <= budget * 0.85 });
  }

  // Zona en común
  const zA = zonesOf(me), zB = zonesOf(cand);
  if (zA.length && zB.length && zonesOverlap(zA, zB)) {
    highlights.push({ key: "zone", label: tx("Buscáis en la misma zona"), strong: true });
  }

  if (a && b) {
    if (Math.abs(a.tidiness - b.tidiness) <= 1)
      highlights.push({ key: "tidiness", label: tx("Mismo nivel de orden"), strong: a.tidiness === b.tidiness });
    if (Math.abs(a.social - b.social) <= 1)
      highlights.push({ key: "social", label: tx("Vida social parecida"), strong: a.social === b.social });
    if (a.schedule != null && b.schedule != null && Math.abs(a.schedule - b.schedule) <= 1)
      highlights.push({ key: "schedule", label: tx("Horarios compatibles"), strong: a.schedule === b.schedule });
    if (a.smoker === b.smoker)
      highlights.push({ key: "smoke", label: a.smoker ? tx("Ambos fumáis") : tx("Ninguno fuma"), strong: true });
    if (a.hasOrNeedsPet && b.hasOrNeedsPet)
      highlights.push({ key: "pets", label: tx("Los dos con mascota"), strong: true });
    else if (a.hasOrNeedsPet || b.hasOrNeedsPet)
      highlights.push({ key: "pets", label: "Pet-friendly", strong: false });
  }

  // Ocupación y edad
  if (me.occupation === cand.occupation)
    highlights.push({ key: "occupation", label: tx("Misma ocupación"), strong: false });
  if (Math.abs(ageFrom(me.birth_date) - ageFrom(cand.birth_date)) <= 4)
    highlights.push({ key: "age", label: tx("Edad similar"), strong: false });

  return { percent, highlights };
}

// ---------- API pública ----------

/**
 * Candidatos ordenados por afinidad.
 *
 * `mode`:
 *   · "deck"  (RoomMatch) → aplica filtros duros: solo perfiles elegibles,
 *      como el mazo de Tinder. Presupuesto, zona, conflictos, edad…
 *   · "browse" (Explorar)  → NO excluye nada por tus preferencias: se ve TODO
 *      (como Idealista/Badi), ordenado de más a menos compatible. Lo que se sale
 *      de tu barrio, tu presupuesto o tus filtros aparece igual, solo que después.
 */
export async function fetchCandidates(
  me: Profile,
  passportCity?: string | null,
  mode: "deck" | "browse" = "deck",
): Promise<ScoredCandidate[]> {
  if (!me.role) return [];

  // El servidor ya excluye: yo, admins, baneados, swipeados y bloqueados.
  const { candidates } = await api.get<{ candidates: Profile[] }>(`/candidates?mode=${mode}`);
  return candidates
    // Anuncios marcados "ya encontré roomie" (available=false) no se muestran
    .filter((c) => one(c.provider_profiles)?.available !== false)
    // En "browse" no se descarta por preferencias: todo entra y se ordena.
    .filter((c) => mode === "browse" || passesHardFilters(me, c, passportCity))
    .map((profile) => ({ profile, score: scoreCandidate(me, profile) }))
    .sort((a, b) => b.score - a.score);
}

/** Error lanzado cuando se agota el límite diario de swipes (no premium). */
export class SwipeLimitError extends Error {}
/** Error lanzado cuando ya se ha usado el Super Like del día. */
export class SuperLikeLimitError extends Error {}

/** Registra un swipe. Si es like mutuo, el trigger de la BD crea el match. */
export async function swipe(
  targetId: string,
  liked: boolean,
  origin: "match" | "feed" = "match",
  isSuper = false
): Promise<Match | null> {
  try {
    const { match } = await api.post<{ match: Match | null }>("/swipes", { target: targetId, liked, origin, super: isSuper });
    return match;
  } catch (err) {
    const msg = err instanceof ApiError ? err.message : "";
    if (msg.includes("superlikes")) throw new SuperLikeLimitError(msg);
    if (msg.includes("limite diario")) throw new SwipeLimitError(msg);
    throw err;
  }
}

/** Deshace el último swipe (rewind estilo Tinder). */
export async function undoSwipe(targetId: string) {
  await api.del(`/swipes/${targetId}`);
}

const DEFAULT_SWIPES = 100;

/** Swipes restantes hoy (-1 = ilimitado). */
export async function getSwipesRemaining(): Promise<number> {
  return rpc<number>("get_swipes_remaining").catch(() => DEFAULT_SWIPES);
}

/** Super likes restantes hoy. */
export async function getSuperlikesRemaining(): Promise<number> {
  return rpc<number>("get_superlikes_remaining").catch(() => 1);
}

/* ============================================================
 * «POR QUÉ ENCAJÁIS»: 3 motivos concretos, con datos reales
 * ============================================================ */

export interface MatchReason { key: CompatHighlight["key"]; text: string }

const REASON_ORDER: CompatHighlight["key"][] = ["budget", "zone", "tidiness", "schedule", "social", "smoke", "pets", "age", "occupation"];
const MAX_REASONS = 3;
const SLIDER_MAX = 5;

/** Zona común con su nombre original (p. ej. «Gràcia»). */
function commonZone(me: Profile, cand: Profile): string | null {
  const mine = new Set(zonesOf(me).flatMap(zoneTokens));
  const d = roleData(cand);
  const theirs = d.seeker?.zones ?? d.group?.zones ?? (d.provider ? [d.provider.flat_location] : []);
  const hit = theirs.flatMap((z) => z.split(",")).map((z) => z.trim()).find((z) => zoneTokens(z).some((t) => mine.has(t)));
  return hit ?? null;
}

/** Los motivos más fuertes por los que dos perfiles encajan, en frases concretas. */
export function matchReasons(me: Profile, cand: Profile): MatchReason[] {
  const { highlights } = compatibility(me, cand);
  const a = habitsOf(me);
  const b = habitsOf(cand);
  const myBudget = budgetOf(me);
  const theirPrice = priceOf(cand);
  const myPrice = priceOf(me);
  const theirBudget = budgetOf(cand);
  const ageGap = Math.abs(ageFrom(me.birth_date) - ageFrom(cand.birth_date));

  const text = (h: CompatHighlight): string => {
    switch (h.key) {
      case "budget":
        if (myBudget != null && theirPrice != null) return tx("Cuesta {{v0}} €, dentro de tu presupuesto de {{v1}} €", { v0: theirPrice, v1: myBudget });
        if (myPrice != null && theirBudget != null) return tx("Su presupuesto ({{v0}} €) cubre tu precio de {{v1}} €", { v0: theirBudget, v1: myPrice });
        return h.label;
      case "zone": {
        const z = commonZone(me, cand);
        return z ? tx("Los dos buscáis en {{v0}}", { v0: z }) : h.label;
      }
      case "tidiness":
        return a && b && a.tidiness === b.tidiness ? tx("Mismo nivel de orden ({{v0}}/{{v1}})", { v0: a.tidiness, v1: SLIDER_MAX }) : tx("Nivel de orden muy parecido");
      case "schedule":
        return a && b && a.schedule === b.schedule ? tx("Mismos horarios") : tx("Horarios compatibles");
      case "social":
        return a && b && a.social === b.social ? tx("Misma idea de vida social en casa") : tx("Vida social parecida en casa");
      case "smoke":
        return a && !a.smoker ? tx("Ninguno de los dos fuma") : tx("Los dos fumáis");
      case "pets":
        return h.strong ? tx("Los dos tenéis o queréis mascota") : tx("Mascotas bienvenidas");
      case "age":
        return ageGap === 0 ? tx("Tenéis la misma edad") : (ageGap === 1 ? tx("Os lleváis 1 año") : tx("Os lleváis {{v0}} años", { v0: ageGap }));
      case "occupation":
        return tx("Tenéis la misma ocupación");
      default:
        return h.label;
    }
  };

  return [...highlights]
    .sort((x, y) => Number(y.strong) - Number(x.strong) || REASON_ORDER.indexOf(x.key) - REASON_ORDER.indexOf(y.key))
    .slice(0, MAX_REASONS)
    .map((h) => ({ key: h.key, text: text(h) }));
}
