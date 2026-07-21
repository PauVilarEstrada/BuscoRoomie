import { supabase } from "../lib/supabase";
import type { Profile } from "../types/db";
import { hasAiAssistant } from "../lib/badges";

/** Generaciones al día (debe coincidir con AI_DAILY_LIMIT de la Edge Function). */
export const AI_DAILY_LIMIT = 15;

export interface AssistantResult {
  bios: string[];
  score: number;
  tips: string[];
  /** true si lo ha generado el modelo; false si es el generador local. */
  ai: boolean;
}

export class PlanRequiredError extends Error {
  constructor() { super("plan_required"); }
}
export class DailyLimitError extends Error {
  constructor() { super("daily_limit"); }
}

interface AssistantInput {
  ideas: string;
  lang: string;
  profile: Profile;
  completeness?: number;
}

/**
 * Pide al asistente propuestas de biografía.
 *
 * El control real de "solo planes de pago" está en el servidor
 * (la Edge Function llama a effective_plan()); aquí comprobamos también
 * para no gastar una llamada y poder enseñar el mensaje adecuado.
 */
export async function generateBio(input: AssistantInput): Promise<AssistantResult> {
  if (!hasAiAssistant(input.profile)) throw new PlanRequiredError();

  const { data: session } = await supabase.auth.getSession();
  const token = session.session?.access_token;

  try {
    const { data, error } = await supabase.functions.invoke("profile-assistant", {
      body: {
        ideas: input.ideas,
        lang: input.lang,
        role: input.profile.role,
        profile: {
          age: input.profile.birth_date ? ageFrom(input.profile.birth_date) : null,
          occupation: input.profile.occupation,
          location: input.profile.location,
          photos: input.profile.photos?.length ?? 0,
          completeness: input.completeness ?? null,
        },
      },
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    });

    if (error) throw error;

    if (data?.error === "plan_required") throw new PlanRequiredError();
    if (data?.error === "daily_limit") throw new DailyLimitError();

    if (Array.isArray(data?.bios) && data.bios.length) {
      return { bios: data.bios, score: data.score ?? 60, tips: data.tips ?? [], ai: true };
    }
    // Sin proveedor configurado (503) o respuesta vacía → generador local
    return localAssistant(input);
  } catch (e) {
    if (e instanceof PlanRequiredError || e instanceof DailyLimitError) throw e;
    // Cualquier fallo de red o de proveedor: no dejamos al usuario tirado
    return localAssistant(input);
  }
}

/** Créditos que le quedan hoy (para mostrarlo en la interfaz). */
export async function creditsLeft(): Promise<number | null> {
  const { data, error } = await supabase.rpc("ai_credits_left", {
    p_feature: "profile_assistant",
    p_limit: AI_DAILY_LIMIT,
  });
  if (error) return null;
  return typeof data === "number" ? data : null;
}

/* ------------------------------------------------------------------ */
/* Generador local (coste 0, sin conexión, sin proveedor)             */
/* ------------------------------------------------------------------ */

function ageFrom(birthDate: string): number {
  const b = new Date(birthDate);
  const now = new Date();
  let age = now.getFullYear() - b.getFullYear();
  const m = now.getMonth() - b.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < b.getDate())) age--;
  return age;
}

/**
 * Respaldo sin IA: monta biografías a partir de las ideas del usuario con
 * plantillas por idioma. No es tan bueno como el modelo, pero es infinitamente
 * mejor que una bio vacía y funciona siempre.
 */
export function localAssistant({ ideas, lang, profile, completeness }: AssistantInput): AssistantResult {
  const bits = ideas
    .split(/[,;\n.]+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 1)
    .slice(0, 8);

  const l = (lang || "es").split("-")[0];
  const T = TEMPLATES[l] ?? TEMPLATES.en;
  const list = (arr: string[]) => {
    if (arr.length <= 1) return arr[0] ?? "";
    return arr.slice(0, -1).join(", ") + ` ${T.and} ` + arr[arr.length - 1];
  };

  const head = bits.slice(0, 2);
  const tail = bits.slice(2);
  const role = profile.role ?? "room_seeker";

  const bios = [
    `${T.intro1(list(head))} ${tail.length ? T.extra(list(tail)) + " " : ""}${T.closing[role]}`,
    `${T.intro2(list(bits.slice(0, 3)))} ${T.closing[role]}`,
    `${T.intro3(list(head))} ${tail.length ? T.extra(list(tail)) + " " : ""}${T.closing[role]}`,
  ].map((s) => s.replace(/\s+/g, " ").trim());

  // Nota heurística: longitud de las ideas, fotos y completitud del perfil
  const photos = profile.photos?.length ?? 0;
  let score = 35;
  score += Math.min(20, bits.length * 4);
  score += Math.min(20, photos * 5);
  score += Math.round((completeness ?? 50) * 0.25);
  score = Math.max(10, Math.min(95, score));

  const tips: string[] = [];
  if (photos < 3) tips.push(T.tips.photos);
  if (bits.length < 4) tips.push(T.tips.moreInfo);
  if (!profile.phone_verified) tips.push(T.tips.verify);
  if ((completeness ?? 0) < 80) tips.push(T.tips.complete);
  tips.push(T.tips.schedule);

  return { bios, score, tips: tips.slice(0, 5), ai: false };
}

type Tpl = {
  and: string;
  intro1: (s: string) => string;
  intro2: (s: string) => string;
  intro3: (s: string) => string;
  extra: (s: string) => string;
  closing: Record<string, string>;
  tips: { photos: string; moreInfo: string; verify: string; complete: string; schedule: string };
};

const TEMPLATES: Record<string, Tpl> = {
  es: {
    and: "y",
    intro1: (s) => `Hola, soy de ${s}.`,
    intro2: (s) => `En pocas palabras: ${s}.`,
    intro3: (s) => `Lo que me define: ${s}.`,
    extra: (s) => `También ${s}.`,
    closing: {
      room_seeker: "Busco una habitación en un piso tranquilo y con buen ambiente, con gente con la que se pueda hablar y convivir a gusto.",
      room_provider: "Busco a alguien responsable para compartir el piso, con buen rollo y respeto por los espacios comunes.",
      group_seeker: "Busco gente para alquilar un piso juntos y montar una convivencia que funcione desde el primer día.",
    },
    tips: {
      photos: "Sube al menos tres fotos con buena luz donde se te vea la cara: los perfiles con una sola foto reciben muchos menos likes.",
      moreInfo: "Cuenta un poco más: tus horarios, si fumas, si tienes mascota y cómo eres de ordenado. Es lo que más mira la gente.",
      verify: "Verifica tu teléfono para conseguir la insignia. Los perfiles verificados reciben bastantes más respuestas.",
      complete: "Completa el resto de tu ficha. Los perfiles completos se muestran antes que los incompletos.",
      schedule: "Menciona tus horarios (madrugador o nocturno): es el motivo número uno de conflictos entre compañeros de piso.",
    },
  },
  en: {
    and: "and",
    intro1: (s) => `Hi, I'm into ${s}.`,
    intro2: (s) => `In a nutshell: ${s}.`,
    intro3: (s) => `What defines me: ${s}.`,
    extra: (s) => `Also ${s}.`,
    closing: {
      room_seeker: "I'm looking for a room in a calm flat with a good atmosphere and people who are easy to live with.",
      room_provider: "I'm looking for someone reliable to share the flat with, easy-going and respectful of shared spaces.",
      group_seeker: "I'm looking for people to rent a flat with and build a household that works from day one.",
    },
    tips: {
      photos: "Upload at least three well-lit photos where your face is visible: single-photo profiles get far fewer likes.",
      moreInfo: "Say a bit more: your schedule, whether you smoke, whether you have a pet, and how tidy you are. That's what people look at most.",
      verify: "Verify your phone to get the badge. Verified profiles get noticeably more replies.",
      complete: "Fill in the rest of your profile. Complete profiles are shown before incomplete ones.",
      schedule: "Mention your schedule (early bird or night owl): it's the number one source of flatmate conflict.",
    },
  },
};
