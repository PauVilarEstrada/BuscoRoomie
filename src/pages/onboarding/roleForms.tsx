import type { StayLength, GenderPref, GroupStatus, Occupation } from "../../types/db";
import { Field, TextInput, Select, Toggle, Slider, ChipsInput } from "../../components/ui/forms";
import { STAY_LENGTHS, GENDER_PREFS, GROUP_STATUS, BED_TYPES, OCCUPATIONS } from "../../lib/labels";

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
  const set = <K extends keyof SeekerData>(k: K, v: SeekerData[K]) => onChange({ ...data, [k]: v });
  return (
    <div className="flex flex-col gap-4">
      <Field label="Presupuesto máximo (€/mes)">
        <TextInput type="number" min={50} required value={data.budget_max}
          onChange={(e) => set("budget_max", Number(e.target.value))} />
      </Field>
      <ChipsInput label="Zonas donde buscas" values={data.zones}
        onChange={(v) => set("zones", v)} placeholder="Ej. Gràcia, Barcelona" />
      <Field label="Fecha de entrada">
        <TextInput type="date" required value={data.move_in_date}
          onChange={(e) => set("move_in_date", e.target.value)} />
      </Field>
      <Field label="Duración de la estancia">
        <Select value={data.stay_length} onChange={(e) => set("stay_length", e.target.value as StayLength)}>
          {Object.entries(STAY_LENGTHS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </Select>
      </Field>
      <Toggle label="Necesito que acepten mascotas" checked={data.accepts_pets} onChange={(v) => set("accepts_pets", v)} />
      <Toggle label="Quiero baño privado" checked={data.private_bathroom} onChange={(v) => set("private_bathroom", v)} />
      <Toggle label="Quiero habitación amueblada" checked={data.furnished} onChange={(v) => set("furnished", v)} />
      <Toggle label="Soy fumador/a" checked={data.smoker} onChange={(v) => set("smoker", v)} />
      <Field label="Preferencia de sexo para convivir">
        <Select value={data.gender_pref} onChange={(e) => set("gender_pref", e.target.value as GenderPref)}>
          {Object.entries(GENDER_PREFS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </Select>
      </Field>
      <Slider label="Orden y limpieza" value={data.tidiness} onChange={(v) => set("tidiness", v)} minLabel="Relajado" maxLabel="Muy ordenado" />
      <Slider label="Vida social en casa" value={data.social_life} onChange={(v) => set("social_life", v)} minLabel="Tranquila" maxLabel="Muy social" />
      <Slider label="Horarios" value={data.schedule} onChange={(v) => set("schedule", v)} minLabel="Diurno" maxLabel="Nocturno" />

      <p className="mt-2 text-sm font-semibold text-zinc-500">Imprescindibles (filtran del todo)</p>
      <Toggle label="🚭 No fumadores (imprescindible)" checked={data.db_no_smokers} onChange={(v) => set("db_no_smokers", v)} />
      <Toggle label="🐾 Que acepten mascotas (imprescindible)" checked={data.db_pet_friendly} onChange={(v) => set("db_pet_friendly", v)} />
      <Toggle label="🏳️‍🌈 Prefiero ambiente LGTBI-friendly" checked={data.lgbt_pref} onChange={(v) => set("lgbt_pref", v)} />
      <Toggle label="🎓 Soy Erasmus / estudiante internacional" checked={data.is_erasmus} onChange={(v) => set("is_erasmus", v)} />
      <Toggle label="📅 Busco temporada / estancia corta" checked={data.short_term} onChange={(v) => set("short_term", v)} />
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
  const set = <K extends keyof ProviderData>(k: K, v: ProviderData[K]) => onChange({ ...data, [k]: v });
  const toggleOcc = (o: Occupation) =>
    set("occupation_pref", data.occupation_pref.includes(o)
      ? data.occupation_pref.filter((x) => x !== o)
      : [...data.occupation_pref, o]);

  return (
    <div className="flex flex-col gap-4">
      <Field label="Ubicación del piso" hint="Calle o barrio + ciudad. La usaremos para situarlo en el mapa.">
        <TextInput required placeholder="Ej. Carrer de Sants, Barcelona" value={data.flat_location}
          onChange={(e) => set("flat_location", e.target.value)} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Precio (€/mes)">
          <TextInput type="number" min={50} required value={data.price} onChange={(e) => set("price", Number(e.target.value))} />
        </Field>
        <Field label="Fianza (meses)">
          <Select value={data.deposit_months} onChange={(e) => set("deposit_months", Number(e.target.value))}>
            <option value={0}>Sin fianza</option>
            <option value={1}>1 mes</option>
            <option value={2}>2 meses</option>
          </Select>
        </Field>
      </div>
      <Toggle label="Gastos incluidos en el precio" checked={data.bills_included} onChange={(v) => set("bills_included", v)} />
      <div className="grid grid-cols-2 gap-3">
        <Field label="Metros² del piso"><TextInput type="number" min={10} placeholder="m²" value={data.area_m2}
          onChange={(e) => set("area_m2", e.target.value === "" ? "" : Number(e.target.value))} /></Field>
        <Field label="Gastos de comunidad (€/mes)"><TextInput type="number" min={0} placeholder="opcional" value={data.community_fees}
          onChange={(e) => set("community_fees", e.target.value === "" ? "" : Number(e.target.value))} /></Field>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Planta"><TextInput placeholder="Ej. 3º, Bajo, Ático" value={data.floor} onChange={(e) => set("floor", e.target.value)} /></Field>
        <Field label="Orientación">
          <Select value={data.orientation} onChange={(e) => set("orientation", e.target.value)}>
            <option value="">Sin especificar</option>
            {["Exterior", "Interior", "Norte", "Sur", "Este", "Oeste"].map((o) => <option key={o} value={o}>{o}</option>)}
          </Select>
        </Field>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Certificado energético">
          <Select value={data.energy_cert} onChange={(e) => set("energy_cert", e.target.value)}>
            <option value="">Sin especificar</option>
            {["A", "B", "C", "D", "E", "F", "G"].map((c) => <option key={c} value={c}>{c}</option>)}
          </Select>
        </Field>
        <Field label="Disponible desde"><TextInput type="date" value={data.available_from} onChange={(e) => set("available_from", e.target.value)} /></Field>
      </div>
      <Field label="Vídeo o tour virtual (opcional)" hint="Enlace de YouTube o Vimeo (se incrusta en el anuncio).">
        <TextInput placeholder="https://..." value={data.video_url} onChange={(e) => set("video_url", e.target.value)} />
      </Field>
      <div>
        <span className="mb-1.5 block text-sm font-medium">Periodos NO disponibles <span className="text-zinc-400">(opcional)</span></span>
        <div className="flex flex-col gap-2">
          {data.unavailable.map((r, i) => (
            <div key={i} className="flex items-center gap-2">
              <TextInput type="date" value={r.from} onChange={(e) => set("unavailable", data.unavailable.map((x, j) => j === i ? { ...x, from: e.target.value } : x))} />
              <span className="text-zinc-400">–</span>
              <TextInput type="date" value={r.to} onChange={(e) => set("unavailable", data.unavailable.map((x, j) => j === i ? { ...x, to: e.target.value } : x))} />
              <button type="button" onClick={() => set("unavailable", data.unavailable.filter((_, j) => j !== i))}
                className="shrink-0 text-zinc-400 hover:text-red-500">✕</button>
            </div>
          ))}
        </div>
        <button type="button" onClick={() => set("unavailable", [...data.unavailable, { from: "", to: "" }])}
          className="mt-2 rounded-full border border-zinc-300 px-3 py-1.5 text-xs font-medium text-zinc-500 dark:border-zinc-700">
          + Añadir periodo ocupado
        </button>
      </div>

      <p className="mt-2 text-sm font-semibold text-zinc-500">El piso</p>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <Toggle label="Ascensor" checked={data.has_elevator} onChange={(v) => set("has_elevator", v)} />
        <Toggle label="Terraza / balcón" checked={data.has_terrace} onChange={(v) => set("has_terrace", v)} />
        <Toggle label="Aire acondicionado" checked={data.has_ac} onChange={(v) => set("has_ac", v)} />
        <Toggle label="Calefacción" checked={data.has_heating} onChange={(v) => set("has_heating", v)} />
        <Toggle label="Lavavajillas" checked={data.has_dishwasher} onChange={(v) => set("has_dishwasher", v)} />
      </div>
      <Field label="Personas que vivirán en total (contándote)">
        <TextInput type="number" min={1} max={12} value={data.total_people} onChange={(e) => set("total_people", Number(e.target.value))} />
      </Field>

      <p className="mt-2 text-sm font-semibold text-zinc-500">La habitación</p>
      <Toggle label="Amueblada" checked={data.room_furnished} onChange={(v) => set("room_furnished", v)} />
      <Field label="Tipo de cama">
        <Select value={data.bed_type} onChange={(e) => set("bed_type", e.target.value)}>
          {BED_TYPES.map((b) => <option key={b} value={b}>{b}</option>)}
        </Select>
      </Field>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <Toggle label="Ventana exterior" checked={data.room_has_window} onChange={(v) => set("room_has_window", v)} />
        <Toggle label="Baño propio" checked={data.room_has_bathroom} onChange={(v) => set("room_has_bathroom", v)} />
        <Toggle label="Escritorio" checked={data.room_has_desk} onChange={(v) => set("room_has_desk", v)} />
      </div>

      <p className="mt-2 text-sm font-semibold text-zinc-500">A quién buscas</p>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Edad mínima">
          <TextInput type="number" min={16} max={99} value={data.age_min} onChange={(e) => set("age_min", Number(e.target.value))} />
        </Field>
        <Field label="Edad máxima">
          <TextInput type="number" min={16} max={99} value={data.age_max} onChange={(e) => set("age_max", Number(e.target.value))} />
        </Field>
      </div>
      <div>
        <span className="mb-1.5 block text-sm font-medium">Ocupación (vacío = cualquiera)</span>
        <div className="flex flex-wrap gap-1.5">
          {(Object.entries(OCCUPATIONS) as [Occupation, string][]).map(([v, l]) => (
            <button key={v} type="button" onClick={() => toggleOcc(v)}
              className={`rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                data.occupation_pref.includes(v)
                  ? "border-brand-500 bg-brand-50 text-brand-600 dark:bg-brand-500/10 dark:text-brand-400"
                  : "border-zinc-300 text-zinc-500 dark:border-zinc-700"
              }`}>
              {l}
            </button>
          ))}
        </div>
      </div>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <Toggle label="Acepto parejas" checked={data.accepts_couples} onChange={(v) => set("accepts_couples", v)} />
        <Toggle label="Acepto mascotas" checked={data.accepts_pets} onChange={(v) => set("accepts_pets", v)} />
        <Toggle label="Acepto fumadores" checked={data.accepts_smokers} onChange={(v) => set("accepts_smokers", v)} />
      </div>
      <Field label="Preferencia de sexo">
        <Select value={data.gender_pref} onChange={(e) => set("gender_pref", e.target.value as GenderPref)}>
          {Object.entries(GENDER_PREFS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </Select>
      </Field>
      <p className="mt-2 text-sm font-semibold text-zinc-500">Ambiente del piso</p>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Idioma principal en casa"><TextInput placeholder="Ej. Español, Inglés" value={data.home_language} onChange={(e) => set("home_language", e.target.value)} /></Field>
        <Field label="Edad de los convivientes">
          <div className="flex items-center gap-1">
            <TextInput type="number" placeholder="mín" value={data.housemates_age_min} onChange={(e) => set("housemates_age_min", e.target.value === "" ? "" : Number(e.target.value))} />
            <TextInput type="number" placeholder="máx" value={data.housemates_age_max} onChange={(e) => set("housemates_age_max", e.target.value === "" ? "" : Number(e.target.value))} />
          </div>
        </Field>
      </div>
      <Toggle label="🏳️‍🌈 Piso LGTBI-friendly" checked={data.lgbt_friendly} onChange={(v) => set("lgbt_friendly", v)} />
      <Toggle label="👫 Ya vive una pareja en el piso" checked={data.has_couple} onChange={(v) => set("has_couple", v)} />
      <Toggle label="📅 Disponible para temporada / estancia corta" checked={data.short_term} onChange={(v) => set("short_term", v)} />
      <Slider label="Orden y limpieza en el piso" value={data.tidiness} onChange={(v) => set("tidiness", v)} minLabel="Relajado" maxLabel="Muy ordenado" />
      <Slider label="Vida social en casa" value={data.social_life} onChange={(v) => set("social_life", v)} minLabel="Tranquila" maxLabel="Muy social" />
      <Slider label="Horarios de la casa" value={data.schedule} onChange={(v) => set("schedule", v)} minLabel="Diurno" maxLabel="Nocturno" />
      <Field label="Describe el piso y el ambiente">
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
  const set = <K extends keyof GroupData>(k: K, v: GroupData[K]) => onChange({ ...data, [k]: v });
  return (
    <div className="flex flex-col gap-4">
      <Field label="Presupuesto máximo por persona (€/mes)">
        <TextInput type="number" min={50} required value={data.budget_per_person}
          onChange={(e) => set("budget_per_person", Number(e.target.value))} />
      </Field>
      <ChipsInput label="Zonas donde buscáis" values={data.zones} onChange={(v) => set("zones", v)} placeholder="Ej. Ruzafa, Valencia" />
      <Field label="Fecha de mudanza objetivo">
        <TextInput type="date" required value={data.move_date} onChange={(e) => set("move_date", e.target.value)} />
      </Field>
      <Field label="Tamaño del grupo que buscas formar">
        <Select value={data.group_size} onChange={(e) => set("group_size", Number(e.target.value))}>
          <option value={2}>2 personas</option>
          <option value={3}>3 personas</option>
          <option value={4}>4 o más</option>
        </Select>
      </Field>
      <Field label="Estado de la búsqueda">
        <Select value={data.status} onChange={(e) => set("status", e.target.value as GroupStatus)}>
          {Object.entries(GROUP_STATUS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </Select>
      </Field>
      <Toggle label="Tengo mascota" checked={data.has_pet} onChange={(v) => set("has_pet", v)} />
      <Toggle label="Fumo" checked={data.smoker} onChange={(v) => set("smoker", v)} />
      <Slider label="Limpieza" value={data.tidiness} onChange={(v) => set("tidiness", v)} minLabel="Relajado" maxLabel="Muy ordenado" />
      <Slider label="Vida social" value={data.social_life} onChange={(v) => set("social_life", v)} minLabel="Tranquila" maxLabel="Muy social" />
      <Field label="¿Cómo repartiríais los gastos?">
        <TextInput value={data.expense_split} onChange={(e) => set("expense_split", e.target.value)} placeholder="Ej. A partes iguales" />
      </Field>
      <Toggle label="🚭 No fumadores (imprescindible)" checked={data.db_no_smokers} onChange={(v) => set("db_no_smokers", v)} />
      <Toggle label="🐾 Pet-friendly (imprescindible)" checked={data.db_pet_friendly} onChange={(v) => set("db_pet_friendly", v)} />
      <Toggle label="🎓 Grupo Erasmus / internacional" checked={data.is_erasmus} onChange={(v) => set("is_erasmus", v)} />
      <Toggle label="📅 Buscamos temporada / estancia corta" checked={data.short_term} onChange={(v) => set("short_term", v)} />
    </div>
  );
}
