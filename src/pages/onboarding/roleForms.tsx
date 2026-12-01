import { useTranslation } from "react-i18next";
import type { StayLength, GenderPref, GroupStatus, Occupation } from "../../types/db";
import { Field, TextInput, Select, Toggle, Slider, ChipsInput } from "../../components/ui/forms";
import AreaInput from "../../components/ui/AreaInput";
import { areaSuggestions } from "../../lib/cities";
import DatePicker from "../../components/ui/DatePicker";
import {
  STAY_LENGTH_KEYS, GENDER_PREF_KEYS, GROUP_STATUS_KEYS, BED_TYPES, OCCUPATION_KEYS,
  stayLengthLabel, genderPrefLabel, groupStatusLabel, bedTypeLabel, occupationLabel,
} from "../../lib/labels";

const ORIENTATIONS = ["Exterior", "Interior", "Norte", "Sur", "Este", "Oeste"];
const ORIENTATION_I18N: Record<string, string> = {
  Exterior: "rf.orient.exterior", Interior: "rf.orient.interior", Norte: "rf.orient.north",
  Sur: "rf.orient.south", Este: "rf.orient.east", Oeste: "rf.orient.west",
};

/* ================= Ruta 1: Busco habitación ================= */

export interface SeekerData {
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
  db_no_smokers: boolean;
  db_pet_friendly: boolean;
  lgbt_pref: boolean;
  is_erasmus: boolean;
  short_term: boolean;
  semester_from?: string | null;
  semester_to?: string | null;
}

export const defaultSeeker: SeekerData = {
  budget_max: 400,
  zones: [],
  move_in_date: new Date().toISOString().slice(0, 10),
  stay_length: "de_6_a_12m",
  accepts_pets: false,
  private_bathroom: false,
  furnished: true,
  gender_pref: "indiferente",
  tidiness: 3,
  social_life: 3,
  schedule: 3,
  smoker: false,
  db_no_smokers: false,
  db_pet_friendly: false,
  lgbt_pref: false,
  is_erasmus: false,
  short_term: false,
};

export function SeekerForm({ data, onChange }: { data: SeekerData; onChange: (d: SeekerData) => void }) {
  const { t } = useTranslation();
  const set = <K extends keyof SeekerData>(k: K, v: SeekerData[K]) => onChange({ ...data, [k]: v });
  return (
    <div className="flex flex-col gap-4">
      <Field label={t("rf.budget_max")}>
        <TextInput type="number" min={50} required value={data.budget_max}
          onChange={(e) => set("budget_max", Number(e.target.value))} />
      </Field>
      <ChipsInput suggest={areaSuggestions} label={t("rf.zones_seek")} values={data.zones}
        onChange={(v) => set("zones", v)} placeholder={t("rf.zones_ph_seek")} />
      <Field label={t("rf.move_in")}>
        <DatePicker required value={data.move_in_date}
          onChange={(v) => set("move_in_date", v)} />
      </Field>
      <Field label={t("rf.stay_length")}>
        <Select value={data.stay_length} onChange={(e) => set("stay_length", e.target.value as StayLength)}>
          {STAY_LENGTH_KEYS.map((v) => <option key={v} value={v}>{stayLengthLabel(v)}</option>)}
        </Select>
      </Field>
      <Toggle label={t("rf.need_pets")} checked={data.accepts_pets} onChange={(v) => set("accepts_pets", v)} />
      <Toggle label={t("rf.want_private_bath")} checked={data.private_bathroom} onChange={(v) => set("private_bathroom", v)} />
      <Toggle label={t("rf.want_furnished")} checked={data.furnished} onChange={(v) => set("furnished", v)} />
      <Toggle label={t("rf.im_smoker")} checked={data.smoker} onChange={(v) => set("smoker", v)} />
      <Field label={t("rf.gender_pref_live")}>
        <Select value={data.gender_pref} onChange={(e) => set("gender_pref", e.target.value as GenderPref)}>
          {GENDER_PREF_KEYS.map((v) => <option key={v} value={v}>{genderPrefLabel(v)}</option>)}
        </Select>
      </Field>
      <Slider label={t("rf.tidiness")} value={data.tidiness} onChange={(v) => set("tidiness", v)} minLabel={t("rf.tidy_min")} maxLabel={t("rf.tidy_max")} />
      <Slider label={t("rf.social")} value={data.social_life} onChange={(v) => set("social_life", v)} minLabel={t("rf.social_min")} maxLabel={t("rf.social_max")} />
      <Slider label={t("rf.schedule")} value={data.schedule} onChange={(v) => set("schedule", v)} minLabel={t("rf.sched_min")} maxLabel={t("rf.sched_max")} />

      <p className="mt-2 text-sm font-semibold text-zinc-500">{t("rf.dealbreakers")}</p>
      <Toggle label={t("rf.db_no_smokers")} checked={data.db_no_smokers} onChange={(v) => set("db_no_smokers", v)} />
      <Toggle label={t("rf.db_pet_friendly")} checked={data.db_pet_friendly} onChange={(v) => set("db_pet_friendly", v)} />
      <Toggle label={t("rf.lgbt_pref")} checked={data.lgbt_pref} onChange={(v) => set("lgbt_pref", v)} />
      <Toggle label={t("rf.erasmus")} checked={data.is_erasmus} onChange={(v) => set("is_erasmus", v)} />
      <Toggle label={t("rf.short_term_seek")} checked={data.short_term} onChange={(v) => set("short_term", v)} />
      {(data.is_erasmus || data.short_term) && (
        <div className="grid grid-cols-2 gap-3">
          <Field label={t("rf.semester_from", "Desde")}>
            <DatePicker value={data.semester_from ?? ""} onChange={(v) => set("semester_from", v || null)} />
          </Field>
          <Field label={t("rf.semester_to", "Hasta")}>
            <DatePicker value={data.semester_to ?? ""} onChange={(v) => set("semester_to", v || null)} />
          </Field>
        </div>
      )}
    </div>
  );
}

/* ================= Ruta 2: Ofrezco habitación ================= */

export interface ProviderData {
  flat_location: string;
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
  bed_type: string;
  room_has_window: boolean;
  room_has_bathroom: boolean;
  room_has_desk: boolean;
  age_min: number;
  age_max: number;
  occupation_pref: Occupation[];
  accepts_couples: boolean;
  accepts_pets: boolean;
  accepts_smokers: boolean;
  gender_pref: GenderPref;
  tidiness: number;
  social_life: number;
  schedule: number;
  flat_bio: string;
  // Ficha ampliada
  area_m2: number | "";
  floor: string;
  orientation: string;
  energy_cert: string;
  community_fees: number | "";
  available_from: string;
  video_url: string;
  unavailable: { from: string; to: string }[];
  lgbt_friendly: boolean;
  home_language: string;
  housemates_age_min: number | "";
  housemates_age_max: number | "";
  has_couple: boolean;
  short_term: boolean;
}

export const defaultProvider: ProviderData = {
  flat_location: "",
  price: 400,
  deposit_months: 1,
  bills_included: false,
  area_m2: "",
  floor: "",
  orientation: "",
  energy_cert: "",
  community_fees: "",
  available_from: new Date().toISOString().slice(0, 10),
  video_url: "",
  unavailable: [],
  lgbt_friendly: false,
  home_language: "",
  housemates_age_min: "",
  housemates_age_max: "",
  has_couple: false,
  short_term: false,
  has_elevator: false,
  has_terrace: false,
  has_ac: false,
  has_heating: true,
  has_dishwasher: false,
  total_people: 3,
  room_furnished: true,
  bed_type: BED_TYPES[0],
  room_has_window: true,
  room_has_bathroom: false,
  room_has_desk: true,
  age_min: 18,
  age_max: 40,
  occupation_pref: [],
  accepts_couples: false,
  accepts_pets: false,
  accepts_smokers: false,
  gender_pref: "indiferente",
  tidiness: 3,
  social_life: 3,
  schedule: 3,
  flat_bio: "",
};

export function ProviderForm({ data, onChange }: { data: ProviderData; onChange: (d: ProviderData) => void }) {
  const { t } = useTranslation();
  const set = <K extends keyof ProviderData>(k: K, v: ProviderData[K]) => onChange({ ...data, [k]: v });
  const toggleOcc = (o: Occupation) =>
    set("occupation_pref", data.occupation_pref.includes(o)
      ? data.occupation_pref.filter((x) => x !== o)
      : [...data.occupation_pref, o]);

  return (
    <div className="flex flex-col gap-4">
      <Field label={t("rf.flat_location")} hint={t("rf.flat_location_hint")}>
        <AreaInput required placeholder={t("rf.flat_location_ph")} value={data.flat_location} onChange={(v) => set("flat_location", v)} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label={t("rf.price")}>
          <TextInput type="number" min={50} required value={data.price} onChange={(e) => set("price", Number(e.target.value))} />
        </Field>
        <Field label={t("rf.deposit")}>
          <Select value={data.deposit_months} onChange={(e) => set("deposit_months", Number(e.target.value))}>
            <option value={0}>{t("rf.deposit_0")}</option>
            <option value={1}>{t("rf.deposit_1")}</option>
            <option value={2}>{t("rf.deposit_2")}</option>
          </Select>
        </Field>
      </div>
      <Toggle label={t("rf.bills_included")} checked={data.bills_included} onChange={(v) => set("bills_included", v)} />
      <div className="grid grid-cols-2 gap-3">
        <Field label={t("rf.area_m2")}><TextInput type="number" min={10} placeholder="m²" value={data.area_m2}
          onChange={(e) => set("area_m2", e.target.value === "" ? "" : Number(e.target.value))} /></Field>
        <Field label={t("rf.community_fees")}><TextInput type="number" min={0} placeholder={t("rf.optional")} value={data.community_fees}
          onChange={(e) => set("community_fees", e.target.value === "" ? "" : Number(e.target.value))} /></Field>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field label={t("rf.floor")}><TextInput placeholder={t("rf.floor_ph")} value={data.floor} onChange={(e) => set("floor", e.target.value)} /></Field>
        <Field label={t("rf.orientation")}>
          <Select value={data.orientation} onChange={(e) => set("orientation", e.target.value)}>
            <option value="">{t("rf.unspecified")}</option>
            {ORIENTATIONS.map((o) => <option key={o} value={o}>{t(ORIENTATION_I18N[o])}</option>)}
          </Select>
        </Field>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field label={t("rf.energy_cert")}>
          <Select value={data.energy_cert} onChange={(e) => set("energy_cert", e.target.value)}>
            <option value="">{t("rf.unspecified")}</option>
            {["A", "B", "C", "D", "E", "F", "G"].map((c) => <option key={c} value={c}>{c}</option>)}
          </Select>
        </Field>
        <Field label={t("rf.available_from")}><DatePicker value={data.available_from} onChange={(v) => set("available_from", v)} /></Field>
      </div>
      <Field label={t("rf.video")} hint={t("rf.video_hint")}>
        <TextInput placeholder="https://..." value={data.video_url} onChange={(e) => set("video_url", e.target.value)} />
      </Field>
      <div>
        <span className="mb-1.5 block text-sm font-medium">{t("rf.unavailable")} <span className="text-zinc-400">{t("rf.unavailable_opt")}</span></span>
        <div className="flex flex-col gap-2">
          {data.unavailable.map((r, i) => (
            <div key={i} className="flex items-center gap-2">
              <DatePicker className="flex-1" value={r.from} onChange={(v) => set("unavailable", data.unavailable.map((x, j) => j === i ? { ...x, from: v } : x))} />
              <span className="text-zinc-400">–</span>
              <DatePicker className="flex-1" value={r.to} onChange={(v) => set("unavailable", data.unavailable.map((x, j) => j === i ? { ...x, to: v } : x))} />
              <button type="button" onClick={() => set("unavailable", data.unavailable.filter((_, j) => j !== i))}
                className="shrink-0 text-zinc-400 hover:text-red-500">✕</button>
            </div>
          ))}
        </div>
        <button type="button" onClick={() => set("unavailable", [...data.unavailable, { from: "", to: "" }])}
          className="mt-2 rounded-full border border-zinc-300 px-3 py-1.5 text-xs font-medium text-zinc-500 dark:border-zinc-700">
          {t("rf.add_period")}
        </button>
      </div>

      <p className="mt-2 text-sm font-semibold text-zinc-500">{t("rf.flat_section")}</p>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <Toggle label={t("rf.elevator")} checked={data.has_elevator} onChange={(v) => set("has_elevator", v)} />
        <Toggle label={t("rf.terrace")} checked={data.has_terrace} onChange={(v) => set("has_terrace", v)} />
        <Toggle label={t("rf.ac")} checked={data.has_ac} onChange={(v) => set("has_ac", v)} />
        <Toggle label={t("rf.heating")} checked={data.has_heating} onChange={(v) => set("has_heating", v)} />
        <Toggle label={t("rf.dishwasher")} checked={data.has_dishwasher} onChange={(v) => set("has_dishwasher", v)} />
      </div>
      <Field label={t("rf.total_people")}>
        <TextInput type="number" min={1} max={12} value={data.total_people} onChange={(e) => set("total_people", Number(e.target.value))} />
      </Field>

      <p className="mt-2 text-sm font-semibold text-zinc-500">{t("rf.room_section")}</p>
      <Toggle label={t("rf.furnished")} checked={data.room_furnished} onChange={(v) => set("room_furnished", v)} />
      <Field label={t("rf.bed_type")}>
        <Select value={data.bed_type} onChange={(e) => set("bed_type", e.target.value)}>
          {BED_TYPES.map((b) => <option key={b} value={b}>{bedTypeLabel(b)}</option>)}
        </Select>
      </Field>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <Toggle label={t("rf.window_ext")} checked={data.room_has_window} onChange={(v) => set("room_has_window", v)} />
        <Toggle label={t("rf.own_bath")} checked={data.room_has_bathroom} onChange={(v) => set("room_has_bathroom", v)} />
        <Toggle label={t("rf.desk")} checked={data.room_has_desk} onChange={(v) => set("room_has_desk", v)} />
      </div>

      <p className="mt-2 text-sm font-semibold text-zinc-500">{t("rf.who_section")}</p>
      <div className="grid grid-cols-2 gap-3">
        <Field label={t("rf.age_min")}>
          <TextInput type="number" min={16} max={99} value={data.age_min} onChange={(e) => set("age_min", Number(e.target.value))} />
        </Field>
        <Field label={t("rf.age_max")}>
          <TextInput type="number" min={16} max={99} value={data.age_max} onChange={(e) => set("age_max", Number(e.target.value))} />
        </Field>
      </div>
      <div>
        <span className="mb-1.5 block text-sm font-medium">{t("rf.occupation_any")}</span>
        <div className="flex flex-wrap gap-1.5">
          {OCCUPATION_KEYS.map((v) => (
            <button key={v} type="button" onClick={() => toggleOcc(v)}
              className={`rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                data.occupation_pref.includes(v)
                  ? "border-brand-500 bg-brand-50 text-brand-600 dark:bg-brand-500/10 dark:text-brand-400"
                  : "border-zinc-300 text-zinc-500 dark:border-zinc-700"
              }`}>
              {occupationLabel(v)}
            </button>
          ))}
        </div>
      </div>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <Toggle label={t("rf.accept_couples")} checked={data.accepts_couples} onChange={(v) => set("accepts_couples", v)} />
        <Toggle label={t("rf.accept_pets")} checked={data.accepts_pets} onChange={(v) => set("accepts_pets", v)} />
        <Toggle label={t("rf.accept_smokers")} checked={data.accepts_smokers} onChange={(v) => set("accepts_smokers", v)} />
      </div>
      <Field label={t("rf.gender_pref")}>
        <Select value={data.gender_pref} onChange={(e) => set("gender_pref", e.target.value as GenderPref)}>
          {GENDER_PREF_KEYS.map((v) => <option key={v} value={v}>{genderPrefLabel(v)}</option>)}
        </Select>
      </Field>
      <p className="mt-2 text-sm font-semibold text-zinc-500">{t("rf.env_section")}</p>
      <div className="grid grid-cols-2 gap-3">
        <Field label={t("rf.home_language")}><TextInput placeholder={t("rf.home_language_ph")} value={data.home_language} onChange={(e) => set("home_language", e.target.value)} /></Field>
        <Field label={t("rf.housemates_age")}>
          <div className="flex items-center gap-1">
            <TextInput type="number" placeholder={t("rf.min")} value={data.housemates_age_min} onChange={(e) => set("housemates_age_min", e.target.value === "" ? "" : Number(e.target.value))} />
            <TextInput type="number" placeholder={t("rf.max")} value={data.housemates_age_max} onChange={(e) => set("housemates_age_max", e.target.value === "" ? "" : Number(e.target.value))} />
          </div>
        </Field>
      </div>
      <Toggle label={t("rf.lgbt_flat")} checked={data.lgbt_friendly} onChange={(v) => set("lgbt_friendly", v)} />
      <Toggle label={t("rf.has_couple")} checked={data.has_couple} onChange={(v) => set("has_couple", v)} />
      <Toggle label={t("rf.short_term_provide")} checked={data.short_term} onChange={(v) => set("short_term", v)} />
      <Slider label={t("rf.tidiness_flat")} value={data.tidiness} onChange={(v) => set("tidiness", v)} minLabel={t("rf.tidy_min")} maxLabel={t("rf.tidy_max")} />
      <Slider label={t("rf.social")} value={data.social_life} onChange={(v) => set("social_life", v)} minLabel={t("rf.social_min")} maxLabel={t("rf.social_max")} />
      <Slider label={t("rf.schedule_flat")} value={data.schedule} onChange={(v) => set("schedule", v)} minLabel={t("rf.sched_min")} maxLabel={t("rf.sched_max")} />
      <Field label={t("rf.describe_flat")}>
        <textarea rows={3} required value={data.flat_bio} onChange={(e) => set("flat_bio", e.target.value)}
          className="w-full rounded-xl border border-zinc-300 bg-white px-4 py-2.5 text-sm outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20 dark:border-zinc-700 dark:bg-zinc-900" />
      </Field>
    </div>
  );
}

/* ================= Ruta 3: Busco gente para alquilar juntos ================= */

export interface GroupData {
  budget_per_person: number;
  zones: string[];
  move_date: string;
  group_size: number;
  status: GroupStatus;
  has_pet: boolean;
  smoker: boolean;
  tidiness: number;
  social_life: number;
  expense_split: string;
  db_no_smokers: boolean;
  db_pet_friendly: boolean;
  is_erasmus: boolean;
  short_term: boolean;
}

export const defaultGroup: GroupData = {
  budget_per_person: 400,
  zones: [],
  move_date: new Date().toISOString().slice(0, 10),
  group_size: 3,
  status: "desde_cero",
  has_pet: false,
  smoker: false,
  tidiness: 3,
  social_life: 3,
  expense_split: "A partes iguales",
  db_no_smokers: false,
  db_pet_friendly: false,
  is_erasmus: false,
  short_term: false,
};

export function GroupForm({ data, onChange }: { data: GroupData; onChange: (d: GroupData) => void }) {
  const { t } = useTranslation();
  const set = <K extends keyof GroupData>(k: K, v: GroupData[K]) => onChange({ ...data, [k]: v });
  return (
    <div className="flex flex-col gap-4">
      <Field label={t("rf.budget_person")}>
        <TextInput type="number" min={50} required value={data.budget_per_person}
          onChange={(e) => set("budget_per_person", Number(e.target.value))} />
      </Field>
      <ChipsInput suggest={areaSuggestions} label={t("rf.zones_group")} values={data.zones} onChange={(v) => set("zones", v)} placeholder={t("rf.zones_ph_group")} />
      <Field label={t("rf.move_date")}>
        <DatePicker required value={data.move_date} onChange={(v) => set("move_date", v)} />
      </Field>
      <Field label={t("rf.group_size")}>
        <Select value={data.group_size} onChange={(e) => set("group_size", Number(e.target.value))}>
          <option value={2}>{t("rf.people_2")}</option>
          <option value={3}>{t("rf.people_3")}</option>
          <option value={4}>{t("rf.people_4")}</option>
        </Select>
      </Field>
      <Field label={t("rf.search_status")}>
        <Select value={data.status} onChange={(e) => set("status", e.target.value as GroupStatus)}>
          {GROUP_STATUS_KEYS.map((v) => <option key={v} value={v}>{groupStatusLabel(v)}</option>)}
        </Select>
      </Field>
      <Toggle label={t("rf.have_pet")} checked={data.has_pet} onChange={(v) => set("has_pet", v)} />
      <Toggle label={t("rf.i_smoke")} checked={data.smoker} onChange={(v) => set("smoker", v)} />
      <Slider label={t("rf.cleanliness")} value={data.tidiness} onChange={(v) => set("tidiness", v)} minLabel={t("rf.tidy_min")} maxLabel={t("rf.tidy_max")} />
      <Slider label={t("rf.social_group")} value={data.social_life} onChange={(v) => set("social_life", v)} minLabel={t("rf.social_min")} maxLabel={t("rf.social_max")} />
      <Field label={t("rf.expense_split_q")}>
        <TextInput value={data.expense_split} onChange={(e) => set("expense_split", e.target.value)} placeholder={t("rf.expense_split_ph")} />
      </Field>
      <Toggle label={t("rf.db_no_smokers")} checked={data.db_no_smokers} onChange={(v) => set("db_no_smokers", v)} />
      <Toggle label={t("rf.pet_friendly_db")} checked={data.db_pet_friendly} onChange={(v) => set("db_pet_friendly", v)} />
      <Toggle label={t("rf.erasmus_group")} checked={data.is_erasmus} onChange={(v) => set("is_erasmus", v)} />
      <Toggle label={t("rf.short_term_group")} checked={data.short_term} onChange={(v) => set("short_term", v)} />
    </div>
  );
}
