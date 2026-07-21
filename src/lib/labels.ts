// Etiquetas en español de los enums de la BD (la UI por defecto es ES)
import type { Gender, Occupation, StayLength, GenderPref, GroupStatus, BlockReason } from "../types/db";

export const GENDERS: Record<Gender, string> = {
  hombre: "Hombre",
  mujer: "Mujer",
  transgenero: "Transgénero",
  no_binario: "No binario",
  genero_fluido: "Género fluido",
  agenero: "Agénero",
  prefiero_no_decirlo: "Prefiero no decirlo",
  otro: "Otro",
};

export const OCCUPATIONS: Record<Occupation, string> = {
  estudiante: "Estudiante",
  trabajo_presencial: "Trabajo presencial",
  teletrabajo: "Teletrabajo",
  buscando_empleo: "Buscando empleo",
};

export const STAY_LENGTHS: Record<StayLength, string> = {
  menos_3m: "Menos de 3 meses",
  de_3_a_6m: "3 a 6 meses",
  de_6_a_12m: "6 a 12 meses",
  larga: "Larga estancia",
};

export const GENDER_PREFS: Record<GenderPref, string> = {
  hombres: "Hombres",
  mujeres: "Mujeres",
  indiferente: "Indiferente",
};

export const GROUP_STATUS: Record<GroupStatus, string> = {
  pisos_fichados: "Ya tenemos pisos fichados",
  desde_cero: "Empezamos desde cero",
};

export const BED_TYPES = ["Individual", "Doble", "Queen", "Sofá cama", "Sin cama"];

export const BLOCK_REASONS: Record<BlockReason, string> = {
  spam: "Spam o publicidad",
  acoso: "Acoso o mensajes ofensivos",
  contenido_inapropiado: "Contenido inapropiado",
  perfil_falso: "Perfil falso",
  estafa: "Intento de estafa",
  otro: "Otro motivo",
};

// Prompts de perfil (dan más contexto que la bio)
export const PROMPTS: { key: string; label: string; placeholder: string }[] = [
  { key: "bedtime", label: "Mi hora de dormir suele ser…", placeholder: "Ej. sobre las 23:30" },
  { key: "weekend", label: "Un finde ideal en casa es…", placeholder: "Ej. peli y planazo tranquilo" },
  { key: "cooking", label: "En la cocina soy…", placeholder: "Ej. me encanta cocinar para todos" },
  { key: "dealbreaker", label: "Lo que no soporto de un roomie…", placeholder: "Ej. dejar los platos sin fregar" },
  { key: "about", label: "Algo que deberías saber de mí…", placeholder: "Ej. teletrabajo y soy muy de plantas" },
];

export const ROLE_LABELS = {
  room_seeker: "Busco habitación",
  room_provider: "Ofrezco habitación",
  group_seeker: "Busco gente para alquilar juntos",
} as const;
