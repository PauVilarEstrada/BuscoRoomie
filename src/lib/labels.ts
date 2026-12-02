// Etiquetas traducibles de los enums de la BD.
// Los VALORES de los enums (claves) son los que se guardan en la base de datos y
// no cambian nunca; solo se traduce el texto que se muestra al usuario.
import { tx } from "./tx";
import i18n from "./i18n";
import type { Gender, Occupation, StayLength, GenderPref, GroupStatus, BlockReason } from "../types/db";

/** Traduce con el idioma actual (sirve dentro y fuera de componentes). */
const tr = (key: string) => i18n.t(key);

// ---- Listas de claves para iterar en los <select> ----
export const GENDER_KEYS: Gender[] = [
  "hombre", "mujer", "transgenero", "no_binario",
  "genero_fluido", "agenero", "prefiero_no_decirlo", "otro",
];
export const OCCUPATION_KEYS: Occupation[] = [
  "estudiante", "trabajo_presencial", "teletrabajo", "buscando_empleo",
];
export const STAY_LENGTH_KEYS: StayLength[] = [
  "menos_3m", "de_3_a_6m", "de_6_a_12m", "larga",
];
export const GENDER_PREF_KEYS: GenderPref[] = ["hombres", "mujeres", "indiferente"];
export const GROUP_STATUS_KEYS: GroupStatus[] = ["pisos_fichados", "desde_cero"];
export const BLOCK_REASON_KEYS: BlockReason[] = [
  "spam", "acoso", "contenido_inapropiado", "perfil_falso", "estafa", "otro",
];

// Los valores de tipo de cama se guardan en la BD como estas cadenas canónicas.
export const BED_TYPES = [tx("Individual"), tx("Doble"), tx("Queen"), tx("Sofá cama"), tx("Sin cama")];
const BED_TYPE_I18N: Record<string, string> = {
  "Individual": "enums.bed.individual",
  "Doble": "enums.bed.double",
  "Queen": "enums.bed.queen",
  "Sofá cama": "enums.bed.sofa",
  "Sin cama": "enums.bed.none",
};

// ---- Traductores (devuelven el texto en el idioma actual) ----
export const genderLabel = (g: Gender) => tr(`enums.gender.${g}`);
export const occupationLabel = (o: Occupation) => tr(`enums.occupation.${o}`);
export const stayLengthLabel = (s: StayLength) => tr(`enums.stay.${s}`);
export const genderPrefLabel = (g: GenderPref) => tr(`enums.gender_pref.${g}`);
export const groupStatusLabel = (s: GroupStatus) => tr(`enums.group_status.${s}`);
export const blockReasonLabel = (r: BlockReason) => tr(`enums.block_reason.${r}`);
export const bedTypeLabel = (b: string) => (BED_TYPE_I18N[b] ? tr(BED_TYPE_I18N[b]) : b);
export const roleLabel = (r: "room_seeker" | "room_provider" | "group_seeker") =>
  tr(`enums.role.${r}`);

// Prompts de perfil (dan más contexto que la bio)
export const PROMPT_KEYS = ["bedtime", "weekend", "cooking", "dealbreaker", "about"] as const;
export const promptLabel = (key: string) => tr(`prompts.${key}.label`);
export const promptPlaceholder = (key: string) => tr(`prompts.${key}.placeholder`);
