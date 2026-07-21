import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import Button from "../../components/ui/Button";
import { useProfileStore } from "../../stores/profileStore";
import { saveRole } from "../../services/profileService";
import { geocode } from "../../lib/geocode";
import { one } from "../../types/db";
import { ROLE_LABELS } from "../../lib/labels";
import {
  SeekerForm, ProviderForm, GroupForm,
  defaultSeeker, defaultProvider, defaultGroup,
  type SeekerData, type ProviderData, type GroupData,
} from "../onboarding/roleForms";

/**
 * Edición de las preferencias del rol actual (Ruta 1/2/3).
 * Precarga el formulario con lo que el usuario ya tiene guardado.
 */
export default function EditPreferences() {
  const { profile, refresh } = useProfileStore();
  const [seeker, setSeeker] = useState<SeekerData>(defaultSeeker);
  const [provider, setProvider] = useState<ProviderData>(defaultProvider);
  const [group, setGroup] = useState<GroupData>(defaultGroup);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  // Precargar los datos guardados en el formulario
  useEffect(() => {
    if (!profile) return;
    const s = one(profile.seeker_profiles);
    const p = one(profile.provider_profiles);
    const g = one(profile.group_profiles);
    if (s) setSeeker({ ...defaultSeeker, ...s,
      db_no_smokers: s.db_no_smokers ?? false, db_pet_friendly: s.db_pet_friendly ?? false,
      lgbt_pref: s.lgbt_pref ?? false, is_erasmus: s.is_erasmus ?? false, short_term: s.short_term ?? false });
    if (p) setProvider({
      ...defaultProvider, ...p,
      bed_type: p.bed_type ?? defaultProvider.bed_type,
      occupation_pref: p.occupation_pref ?? [],
      area_m2: p.area_m2 ?? "",
      floor: p.floor ?? "",
      orientation: p.orientation ?? "",
      energy_cert: p.energy_cert ?? "",
      community_fees: p.community_fees ?? "",
      available_from: p.available_from ?? defaultProvider.available_from,
      video_url: p.video_url ?? "",
      unavailable: p.unavailable ?? [],
      lgbt_friendly: p.lgbt_friendly ?? false,
      home_language: p.home_language ?? "",
      housemates_age_min: p.housemates_age_min ?? "",
      housemates_age_max: p.housemates_age_max ?? "",
      has_couple: p.has_couple ?? false,
      short_term: p.short_term ?? false,
    });
    if (g) setGroup({ ...defaultGroup, ...g, expense_split: g.expense_split ?? defaultGroup.expense_split,
      db_no_smokers: g.db_no_smokers ?? false, db_pet_friendly: g.db_pet_friendly ?? false,
      is_erasmus: g.is_erasmus ?? false, short_term: g.short_term ?? false });
  }, [profile]);

  async function save() {
    if (!profile?.role) return;
    setSaving(true);
    setMsg(null);
    try {
      if (profile.role === "room_seeker") await saveRole(profile.role, { ...seeker });
      else if (profile.role === "group_seeker") await saveRole(profile.role, { ...group });
      else {
        // Re-geocodifica si cambió la ubicación
        const prev = one(profile.provider_profiles);
        let coords: { lat: number; lng: number } | null =
          prev && prev.lat != null && prev.lng != null ? { lat: prev.lat, lng: prev.lng } : null;
        if (!prev || prev.flat_location !== provider.flat_location || !coords) {
          coords = (await geocode(provider.flat_location)) ?? coords;
        }
        // Campos numéricos opcionales: "" → null (Postgres no acepta "" en int)
        const numOrNull = (v: number | "") => (v === "" ? null : v);
        await saveRole(profile.role, {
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
      await refresh();
      setMsg("Preferencias guardadas ✓");
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Error al guardar");
    } finally {
      setSaving(false);
    }
  }

  if (!profile?.role) return null;

  return (
    <div className="flex flex-col gap-4">
      <Link to="/app/settings" className="inline-flex items-center gap-1.5 text-sm text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100">
        <ArrowLeft size={16} /> Configuración
      </Link>
      <div>
        <h1 className="text-2xl font-bold">Mis preferencias</h1>
        <p className="text-sm text-zinc-500 dark:text-zinc-400">{ROLE_LABELS[profile.role]}</p>
      </div>

      {msg && (
        <p className={`rounded-xl p-3 text-sm ${msg.includes("✓") ? "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10" : "bg-red-50 text-red-600 dark:bg-red-500/10"}`}>
          {msg}
        </p>
      )}

      <div className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
        {profile.role === "room_seeker" && <SeekerForm data={seeker} onChange={setSeeker} />}
        {profile.role === "room_provider" && <ProviderForm data={provider} onChange={setProvider} />}
        {profile.role === "group_seeker" && <GroupForm data={group} onChange={setGroup} />}
      </div>

      <Button disabled={saving} onClick={save}>{saving ? "Guardando…" : "Guardar preferencias"}</Button>
    </div>
  );
}
