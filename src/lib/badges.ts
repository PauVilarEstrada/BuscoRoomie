import { one, type Profile } from "../types/db";
import { isPremium } from "./plans";
import { profileCompleteness } from "./completeness";

/* ============================================================
 * SISTEMA DE INSIGNIAS DE CONVIVO
 * Hasta 10 insignias. Cada una se "gana" según los datos del perfil.
 * La de veteranía cambia de color según el tiempo en la app.
 * ============================================================ */

export interface Badge {
  id: string;
  label: string;      // texto descriptivo (tooltip)
  emoji: string;
  color: string;      // clases tailwind de fondo/texto para el chip
  short?: string;     // texto corto opcional dentro del chip
  priority: number;   // orden de aparición (menor = antes)
}

// ---- Verificación (3 niveles, 3 colores) ----
export function verificationLevel(p: Profile): number {
  if (p.id_verified) return 3;
  if (p.phone_verified) return 2;
  return 1; // email (obligatorio al registrarse)
}

// ---- Plan de pago (Lite, Plus o Pro) ----
export function isPaidUser(p?: Profile | null): boolean {
  if (!p) return false;
  if (isPremium(p.plan)) return true;
  return Boolean(p.premium_until && new Date(p.premium_until) > new Date());
}

/** El asistente de biografía es local y gratuito para todos. */
export function hasAiAssistant(p?: Profile | null): boolean {
  return Boolean(p);
}

// ---- Veteranía: 10 tramos con color ascendente hasta el dorado 6+ ----
const VETERAN_TIERS: { months: number; label: string; color: string }[] = [
  { months: 72, label: "Leyenda · 6+ años", color: "bg-gradient-to-r from-amber-300 to-yellow-500 text-amber-950" }, // dorado especial
  { months: 60, label: "5 años en Convivo", color: "bg-rose-100 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400" },
  { months: 48, label: "4 años en Convivo", color: "bg-fuchsia-100 text-fuchsia-600 dark:bg-fuchsia-500/15 dark:text-fuchsia-400" },
  { months: 36, label: "3 años en Convivo", color: "bg-violet-100 text-violet-600 dark:bg-violet-500/15 dark:text-violet-400" },
  { months: 24, label: "2 años en Convivo", color: "bg-indigo-100 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-400" },
  { months: 18, label: "Año y medio", color: "bg-blue-100 text-blue-600 dark:bg-blue-500/15 dark:text-blue-400" },
  { months: 12, label: "1 año en Convivo", color: "bg-cyan-100 text-cyan-600 dark:bg-cyan-500/15 dark:text-cyan-400" },
  { months: 6, label: "6 meses", color: "bg-teal-100 text-teal-600 dark:bg-teal-500/15 dark:text-teal-400" },
  { months: 3, label: "3 meses", color: "bg-emerald-100 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400" },
];

function monthsSince(iso?: string): number {
  if (!iso) return 0;
  return (Date.now() - new Date(iso).getTime()) / (1000 * 60 * 60 * 24 * 30.44);
}

function veteranBadge(p: Profile): Badge | null {
  const m = monthsSince(p.created_at);
  const tier = VETERAN_TIERS.find((t) => m >= t.months);
  if (!tier) return null;
  const gold = tier.months >= 72;
  return {
    id: "veteran",
    label: `Antigüedad: ${tier.label}`,
    emoji: gold ? "👑" : "⏳",
    color: tier.color,
    short: gold ? "6+ años" : undefined,
    priority: 2,
  };
}

/** Calcula todas las insignias ganadas por un perfil (para las tarjetas). */
export function computeBadges(p: Profile): Badge[] {
  const badges: Badge[] = [];
  const level = verificationLevel(p);

  // 1) Verificación (color por nivel)
  if (level >= 2) {
    const meta = level === 3
      ? { label: "Identidad verificada (DNI)", color: "bg-emerald-100 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400", emoji: "🛡️" }
      : { label: "Teléfono verificado", color: "bg-sky-100 text-sky-600 dark:bg-sky-500/15 dark:text-sky-400", emoji: "✅" };
    badges.push({ id: "verified", priority: 0, short: level === 3 ? "Verificado+" : "Verificado", ...meta });
  }

  // 2) Piso verificado por el equipo (foto en el piso o videollamada)
  if (one(p.provider_profiles)?.verified_at) {
    badges.push({ id: "flat_verified", label: "Piso verificado por Convivo", emoji: "🏠", short: "Piso verificado",
      color: "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300", priority: 1 });
  }

  // 2b) Erasmus y estancias por semestres
  const seeker = one(p.seeker_profiles);
  if (seeker?.is_erasmus) {
    badges.push({ id: "erasmus", label: "Estudiante Erasmus", emoji: "🎓", short: "Erasmus",
      color: "bg-sky-100 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300", priority: 2 });
  }
  if (seeker?.short_term || one(p.provider_profiles)?.short_term) {
    badges.push({ id: "semester", label: "Estancias por semestres", emoji: "📅", short: "Por semestres",
      color: "bg-violet-100 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300", priority: 2 });
  }

  // 3) Veteranía (multicolor)
  const vet = veteranBadge(p);
  if (vet) badges.push(vet);

  // 4) Ya encontró roomie
  if (p.found_roomie) {
    badges.push({ id: "roomie", label: "Ya ha encontrado roomie aquí", emoji: "🤝", short: "Roomie ✓",
      color: "bg-pink-100 text-pink-600 dark:bg-pink-500/15 dark:text-pink-400", priority: 3 });
  }

  // 5) Bien valorado
  if ((p.rating_count ?? 0) >= 3 && (p.rating_avg ?? 0) >= 4) {
    badges.push({ id: "rated", label: `Bien valorado (${(p.rating_avg ?? 0).toFixed(1)}★)`, emoji: "⭐", short: "Top valorado",
      color: "bg-yellow-100 text-yellow-600 dark:bg-yellow-500/15 dark:text-yellow-400", priority: 4 });
  }

  // 6) Popular
  if ((p.likes_received ?? 0) >= 15) {
    badges.push({ id: "popular", label: "Perfil muy popular", emoji: "🔥", short: "Popular",
      color: "bg-orange-100 text-orange-600 dark:bg-orange-500/15 dark:text-orange-400", priority: 5 });
  }

  // 7) Perfil completo
  if (profileCompleteness(p).percent >= 100) {
    badges.push({ id: "complete", label: "Perfil completo al 100%", emoji: "💯", short: "Completo",
      color: "bg-emerald-100 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400", priority: 6 });
  }

  // 8) Embajador universitario (programa oficial, aprobado por el equipo)
  if (p.ambassador) {
    badges.push({ id: "ambassador", label: "Embajador/a de Convivo en su universidad", emoji: "📣", short: "Embajador/a",
      color: "bg-brand-50 text-brand-600 dark:bg-brand-500/10 dark:text-brand-400", priority: 7 });
  }

  // 9) En pareja
  if (p.partner_name) {
    badges.push({ id: "couple", label: `En pareja con ${p.partner_name}`, emoji: "💑", short: "En pareja",
      color: "bg-rose-100 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400", priority: 8 });
  }

  // 10) Melómano (Spotify conectado)
  if ((p.spotify_artists?.length ?? 0) > 0) {
    badges.push({ id: "music", label: "Gustos musicales conectados", emoji: "🎧", short: "Melómano",
      color: "bg-green-100 text-green-600 dark:bg-green-500/15 dark:text-green-400", priority: 9 });
  }

  return badges.sort((a, b) => a.priority - b.priority);
}

/** Catálogo completo (para mostrar en "Mis insignias", incluidas las no ganadas). */
export function badgeCatalog(): { id: string; label: string; emoji: string; how: string }[] {
  return [
    { id: "verified", label: "Verificado", emoji: "✅", how: "Verifica tu teléfono o tu DNI (3 niveles con color)." },
    { id: "flat_verified", label: "Piso verificado", emoji: "🏠", how: "Verifica tu piso con una foto desde allí o una videollamada." },
    { id: "erasmus", label: "Erasmus", emoji: "🎓", how: "Indica que eres estudiante Erasmus en tus preferencias." },
    { id: "veteran", label: "Veteranía", emoji: "⏳", how: "Cambia de color con el tiempo: 3m, 6m, 1a… hasta el dorado 6+ años." },
    { id: "roomie", label: "Encontró roomie", emoji: "🤝", how: "Haz tu primer match." },
    { id: "rated", label: "Bien valorado", emoji: "⭐", how: "Consigue 3+ reseñas con media ≥ 4." },
    { id: "popular", label: "Popular", emoji: "🔥", how: "Recibe 15+ likes." },
    { id: "complete", label: "Perfil completo", emoji: "💯", how: "Completa tu perfil al 100%." },
    { id: "ambassador", label: "Embajador/a", emoji: "📣", how: "Únete al programa de embajadores de tu universidad." },
    { id: "couple", label: "En pareja", emoji: "💑", how: "Activa el modo pareja." },
    { id: "music", label: "Melómano", emoji: "🎧", how: "Conecta tus gustos musicales." },
  ];
}
