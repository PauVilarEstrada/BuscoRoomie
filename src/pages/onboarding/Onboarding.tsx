import { tx } from "../../lib/tx";
import { useState, useEffect } from "react";
import { useNavigate } from "react-router";
import { useTranslation } from "react-i18next";
import { motion, AnimatePresence } from "framer-motion";
import { Search, DoorOpen, Users } from "lucide-react";
import Logo from "../../components/ui/Logo";
import Button from "../../components/ui/Button";
import Modal from "../../components/ui/Modal";
import ImageUploader from "../../components/ui/ImageUploader";
import { Field, TextInput, Select, inputClass } from "../../components/ui/forms";
import DatePicker from "../../components/ui/DatePicker";
import {
  GENDER_KEYS, OCCUPATION_KEYS, PROMPT_KEYS,
  genderLabel, occupationLabel, roleLabel, promptLabel,
} from "../../lib/labels";
import { geocode } from "../../lib/geocode";
import { saveBaseProfile, saveRole, uploadPhotos, updateProfileFields } from "../../services/profileService";
import AreaInput from "../../components/ui/AreaInput";

const MIN_FLAT_PHOTOS = 3;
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

const ROLE_OPTIONS: { role: Role; icon: typeof Search }[] = [
  { role: "room_seeker", icon: Search },
  { role: "room_provider", icon: DoorOpen },
  { role: "group_seeker", icon: Users },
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
  const { t } = useTranslation();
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

  // Si ya guardó sus datos básicos en otro dispositivo, se retoma desde la situación.
  useEffect(() => {
    if (draft || !adminProfile || adminProfile.role || !adminProfile.name) return;
    setBase((b) => ({
      ...b,
      name: adminProfile.name,
      last_name: adminProfile.last_name ?? "",
      birth_date: adminProfile.birth_date,
      location: adminProfile.location,
      gender: adminProfile.gender,
      occupation: adminProfile.occupation,
      bio: adminProfile.bio ?? "",
    }));
    setStep((st) => Math.max(st, 1));
  }, [adminProfile]); // eslint-disable-line react-hooks/exhaustive-deps
  const [error, setError] = useState<string | null>(null);

  const setB = <K extends keyof BaseData>(k: K, v: BaseData[K]) => setBase({ ...base, [k]: v });

  // Guarda el borrador (sin fotos) para retomar si el usuario lo deja a medias
  useEffect(() => {
    localStorage.setItem("br-onboarding", JSON.stringify({ step, base, role, seeker, provider, group, prompts }));
  }, [step, base, role, seeker, provider, group, prompts]);

  function baseValid(): boolean {
    return Boolean(base.name && base.birth_date && base.birth_date <= MAX_BIRTH && base.location && base.gender && base.occupation);
  }

  /** Guarda los datos básicos en el servidor: el progreso se conserva en cualquier dispositivo. */
  async function saveBaseStep() {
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
      setStep(1);
    } catch (e) {
      setError(e instanceof Error ? e.message : t("onb.err_save"));
    } finally {
      setSaving(false);
    }
  }

  async function finish(skipPhotos = false) {
    if (!role) return;
    if (!skipPhotos && personPhotos.length < 1) { setError(t("onb.err_photo_person")); return; }
    if (!skipPhotos && role === "room_provider" && flatPhotos.length < MIN_FLAT_PHOTOS) { setError(t("onb.err_photo_flat")); return; }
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
      setError(parts.length ? parts.join(" · ") : t("onb.err_save"));
    } finally {
      setSaving(false);
    }
  }

  const steps = [t("onb.step_about"), t("onb.step_situation"), t("onb.step_details"), t("onb.step_photos")];

  return (
    <div className="mx-auto min-h-dvh max-w-lg px-4 py-6">
      <div className="mb-6 flex items-center justify-between">
        <Logo />
        <span className="text-sm text-subtle">{step + 1}/4</span>
      </div>

      {/* Progreso */}
      <div className="mb-8 flex gap-1.5">
        {steps.map((_, i) => (
          <div key={i} className={`h-1.5 flex-1 rounded-full transition-colors ${i <= step ? "bg-brand-500" : "bg-line"}`} />
        ))}
      </div>

      <AnimatePresence mode="wait">
        <motion.div key={step} initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -24 }} transition={{ duration: 0.25 }}>
          {step === 0 && (
            <div className="flex flex-col gap-4">
              <h1 className="text-2xl font-bold">{t("onb.title_about")}</h1>
              <div className="grid grid-cols-2 gap-3">
                <Field label={t("onb.field_name")}>
                  <TextInput required value={base.name} onChange={(e) => setB("name", e.target.value)} />
                </Field>
                <Field label={t("onb.field_lastname")}>
                  <TextInput value={base.last_name} onChange={(e) => setB("last_name", e.target.value)} />
                </Field>
              </div>
              <Field label={t("onb.field_birth")} hint={t("onb.birth_hint")}>
                <DatePicker required max={MAX_BIRTH} value={base.birth_date} onChange={(v) => setB("birth_date", v)} />
              </Field>
              <Field label={t("onb.field_location")}>
                <AreaInput required value={base.location} onChange={(v) => setB("location", v)} />
              </Field>
              <Field label={t("onb.field_gender")}>
                <Select required value={base.gender} onChange={(e) => setB("gender", e.target.value as Gender)}>
                  <option value="" disabled>{t("onb.select_ph")}</option>
                  {GENDER_KEYS.map((v) => <option key={v} value={v}>{genderLabel(v)}</option>)}
                </Select>
              </Field>
              <Field label={t("onb.field_occupation")}>
                <Select required value={base.occupation} onChange={(e) => setB("occupation", e.target.value as Occupation)}>
                  <option value="" disabled>{t("onb.select_ph")}</option>
                  {OCCUPATION_KEYS.map((v) => <option key={v} value={v}>{occupationLabel(v)}</option>)}
                </Select>
              </Field>
              <Field label={t("onb.field_bio")} hint={t("onb.bio_hint")}>
                <textarea rows={3} value={base.bio} onChange={(e) => setB("bio", e.target.value)} className={inputClass} />
              </Field>

              <details className="group rounded-2xl border border-line bg-surface px-4 py-3">
                <summary className="cursor-pointer list-none text-sm font-medium">
                  {t("onb.more_title")} <span className="text-subtle">{t("onb.more_optional")} {tx("· puedes hacerlo más tarde")}</span>
                </summary>
                <div className="mt-3 flex flex-col gap-2">
                  {PROMPT_KEYS.map((key) => (
                    <input key={key} value={prompts[key] ?? ""} placeholder={promptLabel(key)}
                      onChange={(e) => setPrompts({ ...prompts, [key]: e.target.value })} className={inputClass} />
                  ))}
                </div>
              </details>

              {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
              <Button size="lg" disabled={!baseValid() || saving} loading={saving} onClick={() => void saveBaseStep()}>{t("common.continue")}</Button>
            </div>
          )}

          {step === 1 && (
            <div className="flex flex-col gap-4">
              <h1 className="text-2xl font-bold">{t("onb.title_role")}</h1>
              {ROLE_OPTIONS.map(({ role: r, icon: Icon }) => (
                <button key={r} onClick={() => setRole(r)}
                  className={`flex items-start gap-4 rounded-2xl border-2 p-4 text-left transition ${
                    role === r
                      ? "border-brand-500 bg-brand-50 dark:bg-brand-500/10"
                      : "border-line hover:border-zinc-300 dark:hover:border-zinc-700"
                  }`}>
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-500 dark:bg-brand-500/10 dark:text-brand-400">
                    <Icon size={22} />
                  </span>
                  <span>
                    <span className="block font-bold">{roleLabel(r)}</span>
                    <span className="text-sm text-muted">{t(`onb.role_desc.${r}`)}</span>
                  </span>
                </button>
              ))}
              <div className="flex gap-3">
                <Button variant="outline" onClick={() => setStep(0)}>{tx("Atrás")}</Button>
                <Button className="flex-1" disabled={!role} onClick={() => setConfirmOpen(true)}>{t("common.continue")}</Button>
              </div>
            </div>
          )}

          {step === 2 && role && (
            <div className="flex flex-col gap-4">
              <h1 className="text-2xl font-bold">{roleLabel(role)}</h1>
              {role === "room_seeker" && <SeekerForm data={seeker} onChange={setSeeker} />}
              {role === "room_provider" && <ProviderForm data={provider} onChange={setProvider} />}
              {role === "group_seeker" && <GroupForm data={group} onChange={setGroup} />}
              <div className="flex gap-3">
                <Button variant="outline" onClick={() => setStep(1)}>{tx("Atrás")}</Button>
                <Button className="flex-1" onClick={() => setStep(3)}>{t("common.continue")}</Button>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="flex flex-col gap-5">
              <h1 className="text-2xl font-bold">{t("onb.title_photos")}</h1>
              <ImageUploader label={t("onb.photos_person")} min={1} max={5} files={personPhotos} onChange={setPersonPhotos} />
              {role === "room_provider" && (
                <ImageUploader label={t("onb.photos_flat")} min={3} max={10} files={flatPhotos} onChange={setFlatPhotos} />
              )}
              {error && <p className="text-sm text-red-500">{error}</p>}
              <Button size="lg" loading={saving} onClick={() => void finish()}>
                {saving ? t("onb.saving") : t("onb.finish")}
              </Button>
              <button type="button" disabled={saving} onClick={() => void finish(true)} className="text-sm font-medium text-muted hover:text-fg">
                {tx("Añadir las fotos más tarde")}
              </button>
              <p className="-mt-3 text-center text-xs text-subtle">{tx("Los perfiles con fotos reciben muchos más likes. Te lo recordaremos.")}</p>
            </div>
          )}
        </motion.div>
      </AnimatePresence>

      {/* Modal de confirmación de rol */}
      <Modal open={confirmOpen} onClose={() => setConfirmOpen(false)}>
        <h2 className="text-lg font-bold">{t("onb.confirm_title")}</h2>
        <p className="mt-2 text-sm text-muted">
          {t("onb.confirm_chosen_pre")} <strong>{role ? roleLabel(role) : ""}</strong>. {t("onb.confirm_note")}
        </p>
        <div className="mt-5 flex gap-3">
          <Button variant="secondary" className="flex-1" onClick={() => setConfirmOpen(false)}>{t("common.back")}</Button>
          <Button className="flex-1" onClick={() => { setConfirmOpen(false); setStep(2); }}>{t("onb.confirm_yes")}</Button>
        </div>
      </Modal>
    </div>
  );
}
