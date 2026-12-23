import { tx } from "../../lib/tx";
import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { ImagePlus, Star, Trash2 } from "lucide-react";
import { addPhotos, deletePhoto, photoUrl, setAvatar } from "../../services/profileService";
import { useProfileStore } from "../../stores/profileStore";

const MAX_PHOTOS = 5;

/** Fotos personales: subir, elegir principal y borrar (siempre queda al menos una). */
export default function PhotosSettings() {
  const { t } = useTranslation();
  const { profile, refresh } = useProfileStore();
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const photos = (profile?.photos ?? [])
    .filter((p) => p.kind === "person")
    .sort((a, b) => Number(b.is_avatar ?? false) - Number(a.is_avatar ?? false) || a.position - b.position);

  async function run(fn: () => Promise<unknown>) {
    setBusy(true);
    try {
      await fn();
      await refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card p-5">
      <h2 className="text-base font-semibold">{t("settings.my_photos")}</h2>
      <p className="mb-3 text-sm text-muted">{t("settings.photos_hint")}</p>
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
        {photos.map((p) => (
          <div key={p.id} className={`relative aspect-square overflow-hidden rounded-xl ${p.is_avatar ? "ring-2 ring-brand-500" : ""}`}>
            <img src={photoUrl(p.storage_path)} alt="" className="h-full w-full object-cover" />
            {p.is_avatar && (
              <span className="absolute left-1 top-1 rounded-full bg-brand-600 px-1.5 py-0.5 text-[10px] font-bold text-white">{t("settings.avatar_badge")}</span>
            )}
            <div className="absolute bottom-1 right-1 flex gap-1">
              {!p.is_avatar && (
                <button onClick={() => void run(() => setAvatar(p.id))} disabled={busy} aria-label={t("settings.make_avatar")}
                  className="grid h-7 w-7 place-items-center rounded-full bg-black/60 text-white hover:bg-brand-600"><Star size={14} /></button>
              )}
              {photos.length > 1 && (
                <button onClick={() => void run(() => deletePhoto(p))} disabled={busy} aria-label={t("settings.delete_photo")}
                  className="grid h-7 w-7 place-items-center rounded-full bg-black/60 text-white hover:bg-red-500"><Trash2 size={14} /></button>
              )}
            </div>
          </div>
        ))}
        {photos.length < MAX_PHOTOS && (
          <button onClick={() => fileRef.current?.click()} disabled={busy} aria-label={tx("Añadir fotos")}
            className="grid aspect-square place-items-center rounded-xl border-2 border-dashed border-line text-subtle transition hover:border-brand-400 hover:text-brand-600">
            <ImagePlus size={22} />
          </button>
        )}
      </div>
      <input ref={fileRef} type="file" accept="image/*" multiple hidden
        onChange={(e) => {
          const files = e.target.files;
          if (files?.length) void run(() => addPhotos(Array.from(files), "person", photos.length));
          e.target.value = "";
        }} />
    </section>
  );
}
