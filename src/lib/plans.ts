export type PlanTier = "free" | "lite" | "plus" | "pro";

export interface PlanDef {
  id: PlanTier;
  name: string;
  monthly: number;   // €/mes
  annual: number;    // €/año
  highlight?: boolean;
  limits: { likes: number; chats: number; supers: number; ads: boolean };
  perks: string[];
  /** Ventajas destacadas (se pintan resaltadas). */
  highlightPerks?: string[];
}

export const PLANS: Record<PlanTier, PlanDef> = {
  free: {
    id: "free",
    name: "Free",
    monthly: 0,
    annual: 0,
    limits: { likes: 10, chats: 3, supers: 1, ads: true },
    perks: [
      "10 likes al día en RoomMatch",
      "3 inicios de chat al día",
      "1 Super Like al día",
      "Con anuncios",
    ],
  },
  lite: {
    id: "lite",
    name: "Lite",
    monthly: 0.99,
    annual: 9.99,
    limits: { likes: 20, chats: 5, supers: 2, ads: true },
    perks: [
      "20 likes al día en RoomMatch",
      "5 inicios de chat al día",
      "2 Super Likes al día",
      "1 Boost al día (destaca 30 min)",
      "Insignia en tu perfil",
      "Con anuncios",
    ],
  },
  plus: {
    id: "plus",
    name: "Plus",
    monthly: 2.99,
    annual: 29.99,
    highlight: true,
    limits: { likes: 20, chats: 10, supers: 3, ads: false },
    perks: [
      "Sin anuncios",
      "20 likes al día en RoomMatch",
      "10 inicios de chat al día",
      "3 Super Likes al día",
      "Ver quién te ha dado like",
      "1 Passport al mes (busca en otra ciudad)",
      "Deshacer swipes ilimitado",
      "1 Boost al día (destaca 30 min)",
      "Insignia de plan en tu perfil",
    ],
    highlightPerks: [
      "Asistente de perfil con IA: te escribe la bio, puntúa tu perfil y te dice qué mejorar",
    ],
  },
  pro: {
    id: "pro",
    name: "Pro",
    monthly: 4.99,
    annual: 49.99,
    limits: { likes: 50, chats: 20, supers: 6, ads: false },
    perks: [
      "Todo lo de Plus, y más",
      "50 likes al día en RoomMatch",
      "20 inicios de chat al día",
      "6 Super Likes al día",
      "Ver quién te ha dado like",
      "1 Passport al mes (busca en otra ciudad)",
      "Boost y Top Picks diarios",
      "Máxima visibilidad de tu perfil",
      "Insignia de plan en tu perfil",
    ],
    highlightPerks: [
      "Asistente de perfil con IA: te escribe la bio, puntúa tu perfil y te dice qué mejorar",
      "Exclusivo Pro: ve quién ha visitado tu perfil (últimos 30 días)",
    ],
  },
};

/** Ahorro anual respecto a pagar 12 meses sueltos, en %. */
export function annualDiscount(plan: PlanDef): number {
  if (plan.monthly === 0) return 0;
  return Math.round((1 - plan.annual / (plan.monthly * 12)) * 100);
}

/** Cualquier plan de pago (Lite, Plus o Pro). */
export function isPremium(plan?: PlanTier | null): boolean {
  return plan === "lite" || plan === "plus" || plan === "pro";
}
