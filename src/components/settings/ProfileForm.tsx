import { tx } from "../../lib/tx";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import Button from "../ui/Button";
import AreaInput from "../ui/AreaInput";
import { Field, TextInput, inputClass } from "../ui/forms";
import { updateProfileFields } from "../../services/profileService";
import { useProfileStore } from "../../stores/profileStore";

const EMPTY = { name: "", last_name: "", location: "", bio: "", instagram: "", phone: "", intro_video_url: "", languages: "", music: "" };
const list = (s: string) => s.split(",").map((x) => x.trim()).filter(Boolean);

/** Datos del perfil público. */
export default function ProfileForm() {
  const { t } = useTranslation();
  const { profile, refresh } = useProfileStore();
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    if (!profile) return;
    setForm({
      name: profile.name,
      last_name: profile.last_name ?? "",
      location: profile.location,
      bio: profile.bio,
      instagram: profile.instagram ?? "",
      phone: profile.phone ?? "",
      intro_video_url: profile.intro_video_url ?? "",
      languages: (profile.languages ?? []).join(", "),
      music: (profile.spotify_artists ?? []).join(", "),
    });
  }, [profile]);

  const set = (k: keyof typeof EMPTY, v: string) => setForm((f) => ({ ...f, [k]: v }));

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    try {
      await updateProfileFields({
        name: form.name.trim(),
        last_name: form.last_name.trim() || null,
        location: form.location.trim(),
        bio: form.bio.trim(),
        instagram: form.instagram.trim() || null,
        phone: form.phone.trim() || null,
        intro_video_url: form.intro_video_url.trim() || null,
        languages: list(form.languages),
        spotify_artists: list(form.music),
      });
      await refresh();
      setMsg({ ok: true, text: t("settings.saved_ok") });
    } catch (err) {
      // La BD rechaza cambiar el nombre si se cambió hace menos de 14 días
      setMsg({ ok: false, text: err instanceof Error ? err.message : t("settings.save_error") });
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={(e) => void save(e)} className="card flex flex-col gap-3 p-5">
      <h2 className="text-base font-semibold">{t("settings.profile")}</h2>
      <div className="grid grid-cols-2 gap-3">
        <Field label={t("settings.f_name")} hint={t("settings.f_name_hint")}>
          <TextInput value={form.name} onChange={(e) => set("name", e.target.value)} required />
        </Field>
        <Field label={t("settings.f_lastname")}>
          <TextInput value={form.last_name} onChange={(e) => set("last_name", e.target.value)} />
        </Field>
      </div>
      <Field label={t("settings.f_city")}>
        <AreaInput value={form.location} onChange={(v) => set("location", v)} />
      </Field>
      <Field label={t("settings.f_bio")} hint={`${form.bio.length}/500`}>
        <textarea rows={4} maxLength={500} value={form.bio} onChange={(e) => set("bio", e.target.value)} className={inputClass} />
      </Field>
      <details className="rounded-xl border border-line px-4 py-3">
        <summary className="cursor-pointer text-sm font-medium">{tx("Más datos (opcional)")}</summary>
        <div className="mt-3 flex flex-col gap-3">
          <div className="grid grid-cols-2 gap-3">
            <Field label={tx("Instagram")}>
              <TextInput placeholder="@usuario" value={form.instagram} onChange={(e) => set("instagram", e.target.value)} />
            </Field>
            <Field label={t("settings.f_phone")}>
              <TextInput type="tel" placeholder="+34 ..." value={form.phone} onChange={(e) => set("phone", e.target.value)} />
            </Field>
          </div>
          <Field label={t("settings.f_languages")} hint={t("settings.f_languages_hint")}>
            <TextInput placeholder={t("settings.languages_ph")} value={form.languages} onChange={(e) => set("languages", e.target.value)} />
          </Field>
          <Field label={t("settings.f_music")} hint={t("settings.f_music_hint")}>
            <TextInput placeholder={t("settings.music_ph")} value={form.music} onChange={(e) => set("music", e.target.value)} />
          </Field>
          <Field label={t("settings.f_video")} hint={t("settings.f_video_hint")}>
            <TextInput type="url" placeholder="https://..." value={form.intro_video_url} onChange={(e) => set("intro_video_url", e.target.value)} />
          </Field>
        </div>
      </details>
      {msg && <p role="status" className={`text-sm ${msg.ok ? "text-emerald-600" : "text-red-600"}`}>{msg.text}</p>}
      <Button type="submit" loading={saving}>{t("settings.save_changes")}</Button>
    </form>
  );
}
