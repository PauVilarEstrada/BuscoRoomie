// Tipos de las tablas de la base de datos (espejo de db/migrations)

export type Role = "room_seeker" | "room_provider" | "group_seeker";

export type Gender =
  | "hombre" | "mujer" | "transgenero" | "no_binario" | "genero_fluido"
  | "agenero" | "prefiero_no_decirlo" | "otro";

export type Occupation = "estudiante" | "trabajo_presencial" | "teletrabajo" | "buscando_empleo";
export type StayLength = "menos_3m" | "de_3_a_6m" | "de_6_a_12m" | "larga";
export type GenderPref = "hombres" | "mujeres" | "indiferente";
export type GroupStatus = "pisos_fichados" | "desde_cero";
export type BlockReason = "spam" | "acoso" | "contenido_inapropiado" | "perfil_falso" | "estafa" | "otro";
export type NotificationType = "like_received" | "new_match" | "new_message" | "direct_request" | "search_alert" | "review_received" | "application_update" | "plan_activated"
  | "visit_reminder" | "visit_update" | "listing_verified" | "squad_invite" | "weekly_summary"
  | "listing_check" | "listing_expired" | "waitlist_open" | "ambassador_update";

export interface Photo {
  id: string;
  profile_id: string;
  kind: "person" | "flat";
  storage_path: string;
  position: number;
  is_avatar?: boolean;
}

export interface SeekerProfile {
  profile_id: string;
  budget_max: number;
  zones: string[];
  move_in_date: string;
  stay_length: StayLength;
  accepts_pets: boolean;
  private_bathroom: boolean;
  furnished: boolean;
  gender_pref: GenderPref;
  tidiness: number;
  social_life: number;
  schedule: number;
  smoker: boolean;
  db_no_smokers?: boolean;
  db_pet_friendly?: boolean;
  lgbt_pref?: boolean;
  is_erasmus?: boolean;
  short_term?: boolean;
  verified_at?: string | null;
  semester_from?: string | null;
  semester_to?: string | null;
}

export interface ProviderProfile {
  profile_id: string;
  flat_location: string;
  lat: number | null;
  lng: number | null;
  price: number;
  deposit_months: number;
  bills_included: boolean;
  has_elevator: boolean;
  has_terrace: boolean;
  has_ac: boolean;
  has_heating: boolean;
  has_dishwasher: boolean;
  total_people: number;
  room_furnished: boolean;
  bed_type: string | null;
  room_has_window: boolean;
  room_has_bathroom: boolean;
  room_has_desk: boolean;
  age_min: number;
  age_max: number;
  occupation_pref: Occupation[] | null;
  accepts_couples: boolean;
  accepts_pets: boolean;
  accepts_smokers: boolean;
  gender_pref: GenderPref;
  tidiness: number;
  social_life: number;
  schedule: number;
  flat_bio: string;
  area_m2?: number | null;
  floor?: string | null;
  orientation?: string | null;
  energy_cert?: string | null;
  community_fees?: number | null;
  available_from?: string | null;
  video_url?: string | null;
  views?: number;
  unavailable?: { from: string; to: string }[];
  lgbt_friendly?: boolean;
  home_language?: string | null;
  housemates_age_min?: number | null;
  housemates_age_max?: number | null;
  has_couple?: boolean;
  short_term?: boolean;
  verified_at?: string | null;
  prev_price?: number | null;
  available?: boolean;
}

export type RoomStatus = "disponible" | "alquilada";

export interface Room {
  id: string;
  provider_id: string;
  name: string;
  price: number;
  description: string;
  status: RoomStatus;
  position: number;
  created_at?: string;
}

export interface GroupProfile {
  profile_id: string;
  budget_per_person: number;
  zones: string[];
  move_date: string;
  group_size: number;
  status: GroupStatus;
  has_pet: boolean;
  smoker: boolean;
  tidiness: number;
  social_life: number;
  expense_split: string | null;
  db_no_smokers?: boolean;
  db_pet_friendly?: boolean;
  is_erasmus?: boolean;
  short_term?: boolean;
  verified_at?: string | null;
}

export interface Squad {
  kind: "couple" | "friends";
  members: { id: string; name: string }[] | null;
}

export interface Profile {
  id: string;
  name: string;
  last_name: string | null;
  birth_date: string;
  location: string;
  gender: Gender;
  occupation: Occupation;
  bio: string;
  role: Role | null;
  instagram: string | null;
  phone: string | null;
  created_at: string;
  updated_at: string;
  last_active_at?: string;
  is_banned?: boolean;
  is_admin?: boolean;
  is_root_admin?: boolean;
  is_premium?: boolean;
  plan?: "free" | "lite" | "plus" | "pro";
  plan_period?: "monthly" | "annual" | null;
  phone_verified?: boolean;
  dnd?: boolean;
  dnd_until?: string | null;
  paused_at?: string | null;
  paused_until?: string | null;
  commute_label?: string | null;
  commute_lat?: number | null;
  commute_lng?: number | null;
  rating_avg?: number;
  rating_count?: number;
  weekly_email?: boolean;
  notify_likes?: boolean;
  notify_messages?: boolean;
  notify_alerts?: boolean;
  prompts?: Record<string, string>;
  quiz?: Record<string, string>;
  premium_until?: string | null;
  boost_until?: string | null;
  passports_left?: number;
  passport_city?: string | null;
  partner_id?: string | null;
  partner_name?: string | null;
  squad?: Squad | null;
  id_verified?: boolean;
  intro_video_url?: string | null;
  languages?: string[];
  roomie_type?: string | null;
  found_roomie?: boolean;
  likes_received?: number;
  spotify_artists?: string[];
  id_status?: "none" | "pending" | "verified" | "rejected";
  referrals_count?: number;
  ambassador?: boolean;
  // Joins (PostgREST devuelve objeto en 1-a-1, array en 1-a-N)
  seeker_profiles?: SeekerProfile | SeekerProfile[] | null;
  provider_profiles?: ProviderProfile | ProviderProfile[] | null;
  group_profiles?: GroupProfile | GroupProfile[] | null;
  photos?: Photo[];
}

export interface Match {
  id: string;
  profile_a: string;
  profile_b: string;
  source: "swipe" | "direct";
  created_at: string;
}

export interface Message {
  id: string;
  match_id: string;
  sender_id: string;
  content: string;
  image_path?: string | null;
  audio_path?: string | null;
  audio_secs?: number | null;
  read?: boolean;
  created_at: string;
}

export interface Usage {
  plan: "free" | "lite" | "plus" | "pro";
  ads: boolean;
  likes_limit: number; likes_used: number; likes_left: number;
  chats_limit: number; chats_used: number; chats_left: number;
  supers_limit: number; supers_used: number; supers_left: number;
  reset_at: string;
}

export interface AppNotification {
  id: string;
  user_id: string;
  actor_id: string | null;
  type: NotificationType;
  payload: Record<string, string>;
  read: boolean;
  created_at: string;
}

// ---------- helpers ----------

/** PostgREST puede devolver joins 1-a-1 como objeto o array de 1: normaliza. */
export function one<T>(v: T | T[] | null | undefined): T | null {
  if (!v) return null;
  return Array.isArray(v) ? (v[0] ?? null) : v;
}

export function ageFrom(birthDate: string): number {
  const b = new Date(birthDate);
  const now = new Date();
  let age = now.getFullYear() - b.getFullYear();
  const m = now.getMonth() - b.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < b.getDate())) age--;
  return age;
}
