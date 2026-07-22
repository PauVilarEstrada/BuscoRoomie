import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { Search, DoorOpen, Users } from "lucide-react";
import Logo from "../../components/ui/Logo";
import Button from "../../components/ui/Button";
import Modal from "../../components/ui/Modal";
import ImageUploader from "../../components/ui/ImageUploader";
import { Field, TextInput, Select, inputClass } from "../../components/ui/forms";
import DatePicker from "../../components/ui/DatePicker";
import { GENDERS, OCCUPATIONS, ROLE_LABELS, PROMPTS } from "../../lib/labels";
import { geocode } from "../../lib/geocode";
import { saveBaseProfile, saveRole, uploadPhotos, updateProfileFields } from "../../services/profileService";
import { useProfileStore } from "../../stores/profileStore";
import type { Role, Gender, Occupation } from "../../types/db";
import {
  SeekerForm, ProviderForm, GroupForm,
  defaultSeeker, defaultProvider, defaultGroup,
  type SeekerData, type ProviderData, type GroupData,
} from "./roleForms";

const MAX_BIRTH = (() => {
  const d = new Date();
  d.setFullYear(d.getFullYear() - 16);
  return d.toISOString().slice(0, 10);
})();

const ROLE_OPTIONS: { role: Role; icon: typeof Search; desc: string }[] = [
  { role: "room_seeker", icon: Search, desc: "Estoy buscando una habitación en un piso compartido." },
  { role: "room_provider", icon: DoorOpen, desc: "Tengo una habitación libre y busco roomie." },
  { role: "group_seeker", icon: Users, desc: "Quiero formar un grupo para alquilar un piso desde cero." },
];

interface BaseData {
  name: string;
  last_name: string;
  birth_date: string;
  location: string;
  gender: Gender | "";
  occupation: Occupation | "";
  bio: string;
}

export default function Onboarding() {
  const navigate = useNavigate();
  const refreshProfile = useProfileStore((s) => s.refresh);
  const adminProfile = useProfileStore((s) => s.profile);
  const loadProfile = useProfileStore((s) => s.load);

  // Un admin no tiene perfil de roomie: si llega aquí, directo al panel.
  useEffect(() => { void loadProfile(); }, [loadProfile]);
  useEffect(() => {
    if (adminProfile?.is_admin) navigate("/admin", { replace: true });
  }, [adminProfile, navigate]);

  // Recupera el borrador guardado (texto, no fotos) para no perder el progreso
  const draft = (() => {
    try { return JSON.parse(localStorage.getItem("br-onboarding") ?? "null"); } catch { return null; }
  })();

  const [step, setStep] = useState<number>(draft?.step ?? 0); // 0 base · 1 rol · 2 form rol · 3 fotos
  const [base, setBase] = useState<BaseData>(draft?.base ?? {
    name: "", last_name: "", birth_date: "", location: "", gender: "", occupation: "", bio: "",
  });
  const [role, setRole] = useState<Role | null>(draft?.role ?? null);
  const [prompts, setPrompts] = useState<Record<string, string>>(draft?.prompts ?? {});
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [seeker, setSeeker] = useState<SeekerData>(draft?.seeker ?? defaultSeeker);
  const [provider, setProvider] = useState<ProviderData>(draft?.provider ?? defaultProvider);
  const [group, setGroup] = useState<GroupData>(draft?.group ?? defaultGroup);
  const [personPhotos, setPersonPhotos] = useState<File[]>([]);
  const [flatPhotos, setFlatPhotos] = useState<File[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const setB = <K extends keyof BaseData>(k: K, v: BaseData[K]) => setBase({ ...base, [k]: v });

  // Guarda el borrador (sin fotos) para retomar si el usuario lo deja a medias
  useEffect(() => {
    localStorage.setItem("br-onboarding", JSON.stringify({ step, base, role, seeker, provider, group, prompts }));
  }, [step, base, role, seeker, provider, group, prompts]);

  function baseValid(): boolean {
    return Boolean(base.name && base.birth_date && base.birth_date <= MAX_BIRTH && base.location && base.gender && base.occupation);
  }

  async function finish() {
    if (!role) return;
    if (personPhotos.length < 1) { setError("Sube al menos 1 foto tuya."); return; }
    if (role === "room_provider" && flatPhotos.length < 3) { setError("Sube al menos 3 fotos del piso."); return; }
    setSaving(true);
    setError(null);
    try {
      await saveBaseProfile({
        name: base.name.trim(),
        last_name: base.last_name.trim() || null,
        birth_date: base.birth_date,
        location: base.location.trim(),
        gender: base.gender,
        occupation: base.occupation,
        bio: base.bio.trim(),
      });
      if (role === "room_seeker") await saveRole(role, { ...seeker });
      else if (role === "group_seeker") await saveRole(role, { ...group });
      else {
        const coords = await geocode(provider.flat_location);
        // Los campos numéricos opcionales vienen como "" cuando se dejan en
        // blanco; Postgres no acepta "" en columnas int → convertir a null.
        const numOrNull = (v: number | "") => (v === "" ? null : v);
        await saveRole(role, {
          ...provider,
          area_m2: numOrNull(provider.area_m2),
          community_fees: numOrNull(provider.community_fees),
          housemates_age_min: numOrNull(provider.housemates_age_min),
          housemates_age_max: numOrNull(provider.housemates_age_max),
          occupation_pref: provider.occupation_pref.length ? provider.occupation_pref : null,
          lat: coords?.lat ?? null,
          lng: coords?.lng ?? null,
        });
      }
      const cleanPrompts = Object.fromEntries(Object.entries(prompts).filter(([, v]) => v.trim()));
      if (Object.keys(cleanPrompts).length) await updateProfileFields({ prompts: cleanPrompts });
      await uploadPhotos(personPhotos, "person");
      if (role === "room_provider") await uploadPhotos(flatPhotos, "flat");
      localStorage.removeItem("br-onboarding"); // borrador completado
      await refreshProfile();
      navigate("/app");
    } catch (e) {
      // Los errores de Supabase no son Error normales: sacamos message/details/hint/code
      const err = e as { message?: string; details?: string; hint?: string; code?: string };
      const parts = [err?.message, err?.details, err?.hint, err?.code].filter(Boolean);
      console.error("[onboarding] error al guardar:", e);
      setError(parts.length ? parts.join(" · ") : "Error al guardar el perfil");
    } finally {
      setSaving(false);
    }
  }

  const steps = ["Sobre ti", "Tu situación", "Detalles", "Fotos"];

  return (
    <div className="mx-auto min-h-dvh max-w-lg px-4 py-6">
      <div className="mb-6 flex items-center justify-between">
        <Logo />
        <span className="text-sm text-zinc-400">{step + 1}/4</span>
      </div>

      {/* Progreso */}
      <div className="mb-8 flex gap-1.5">
        {steps.map((_, i) => (
          <div key={i} className={`h-1.5 flex-1 rounded-full transition-colors ${i <= step ? "bg-brand-500" : "bg-zinc-200 dark:bg-zinc-800"}`} />
        ))}
      </div>

      <AnimatePresence mode="wait">
        <motion.div key={step} initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -24 }} transition={{ duration: 0.25 }}>
          {step === 0 && (
            <div className="flex flex-col gap-4">
              <h1 className="text-2xl font-bold">Cuéntanos sobre ti</h1>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Nombre">
                  <TextInput required value={base.name} onChange={(e) => setB("name", e.target.value)} />
                </Field>
                <Field label="Apellidos">
                  <TextInput value={base.last_name} onChange={(e) => setB("last_name", e.target.value)} />
                </Field>
              </div>
              <Field label="Fecha de nacimiento" hint="Debes tener al menos 16 años.">
                <DatePicker required max={MAX_BIRTH} value={base.birth_date} onChange={(v) => setB("birth_date", v)} />
              </Field>
              <Field label="¿Dónde vives ahora?">
                <TextInput required placeholder="Ciudad" value={base.location} onChange={(e) => setB("location", e.target.value)} />
              </Field>
              <Field label="Sexo">
                <Select required value={base.gender} onChange={(e) => setB("gender", e.target.value as Gender)}>
                  <option value="" disabled>Selecciona…</option>
                  {Object.entries(GENDERS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </Select>
              </Field>
              <Field label="Ocupación">
                <Select required value={base.occupation} onChange={(e) => setB("occupation", e.target.value as Occupation)}>
                  <option value="" disabled>Selecciona…</option>
                  {Object.entries(OCCUPATIONS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </Select>
              </Field>
              <Field label="Bio" hint="Preséntate: aficiones, rutina, qué buscas en la convivencia…">
                <textarea rows={3} value={base.bio} onChange={(e) => setB("bio", e.target.value)} className={inputClass} />
              </Field>

              <div>
                <p className="text-sm font-medium">Cuéntate un poco más <span className="text-zinc-400">(opcional, ayuda a conectar)</span></p>
                <div className="mt-2 flex flex-col gap-2">
                  {PROMPTS.map((p) => (
                    <input key={p.key} value={prompts[p.key] ?? ""} placeholder={p.label}
                      onChange={(e) => setPrompts({ ...prompts, [p.key]: e.target.value })} className={inputClass} />
                  ))}
                </div>
              </div>

              <Button disabled={!baseValid()} onClick={() => setStep(1)}>Continuar</Button>
            </div>
          )}

          {step === 1 && (
            <div className="flex flex-col gap-4">
              <h1 className="text-2xl font-bold">¿Qué buscas?</h1>
              {ROLE_OPTIONS.map(({ role: r, icon: Icon, desc }) => (
                <button key={r} onClick={() => setRole(r)}
                  className={`flex items-start gap-4 rounded-2xl border-2 p-4 text-left transition ${
                    role === r
                      ? "border-brand-500 bg-brand-50 dark:bg-brand-500/10"
                      : "border-zinc-200 hover:border-zinc-300 dark:border-zinc-800 dark:hover:border-zinc-700"
                  }`}>
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-500 dark:bg-brand-500/10 dark:text-brand-400">
                    <Icon size={22} />
                  </span>
                  <span>
                    <span className="block font-bold">{ROLE_LABELS[r]}</span>
                    <span className="text-sm text-zinc-500 dark:text-zinc-400">{desc}</span>
                  </span>
                </button>
              ))}
              <Button disabled={!role} onClick={() => setConfirmOpen(true)}>Continuar</Button>
            </div>
          )}

          {step === 2 && role && (
            <div className="flex flex-col gap-4">
              <h1 className="text-2xl font-bold">{ROLE_LABELS[role]}</h1>
              {role === "room_seeker" && <SeekerForm data={seeker} onChange={setSeeker} />}
              {role === "room_provider" && <ProviderForm data={provider} onChange={setProvider} />}
              {role === "group_seeker" && <GroupForm data={group} onChange={setGroup} />}
              <Button onClick={() => setStep(3)}>Continuar</Button>
            </div>
          )}

          {step === 3 && (
            <div className="flex flex-col gap-5">
              <h1 className="text-2xl font-bold">Tus fotos</h1>
              <ImageUploader label="Fotos tuyas" min={1} max={5} files={personPhotos} onChange={setPersonPhotos} />
              {role === "room_provider" && (
                <ImageUploader label="Fotos del piso y la habitación" min={3} max={10} files={flatPhotos} onChange={setFlatPhotos} />
              )}
              {error && <p className="text-sm text-red-500">{error}</p>}
              <Button disabled={saving} onClick={finish}>
                {saving ? "Guardando…" : "Terminar y empezar"}
              </Button>
            </div>
          )}
        </motion.div>
      </AnimatePresence>

      {/* Modal de confirmación de rol */}
      <Modal open={confirmOpen} onClose={() => setConfirmOpen(false)}>
        <h2 className="text-lg font-bold">¿Estás seguro de tu elección?</h2>
        <p className="mt-2 text-sm text-zinc-500 dark:text-zinc-400">
          Has elegido <strong>{role ? ROLE_LABELS[role] : ""}</strong>. Podrás cambiar de situación
          más adelante desde Configuración, pero al hacerlo se borrarán los datos de tu situación actual.
        </p>
        <div className="mt-5 flex gap-3">
          <Button variant="secondary" className="flex-1" onClick={() => setConfirmOpen(false)}>Volver</Button>
          <Button className="flex-1" onClick={() => { setConfirmOpen(false); setStep(2); }}>Sí, continuar</Button>
        </div>
      </Modal>
    </div>
  );
}
