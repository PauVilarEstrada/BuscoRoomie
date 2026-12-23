import { tx } from "../../lib/tx";
import { useEffect, useMemo, useState } from "react";
import qrcode from "qrcode-generator";
import { BadgeCheck, Printer } from "lucide-react";
import Button from "../../components/ui/Button";
import PageHeader from "../../components/ui/PageHeader";
import { photoUrl } from "../../lib/api";
import { occupationLabel, roleLabel, stayLengthLabel } from "../../lib/labels";
import { getReviews, type Review } from "../../services/reviewService";
import { useAuthStore } from "../../stores/authStore";
import { useProfileStore } from "../../stores/profileStore";
import { ageFrom, one } from "../../types/db";

const QR_TYPE = 0;
const QR_CELL = 3;
const QR_MARGIN = 0;
const MAX_REVIEWS = 3;
const SCALE = ["", tx("Muy bajo"), tx("Bajo"), tx("Medio"), tx("Alto"), tx("Muy alto")];

/**
 * Ficha de convivencia: resumen de una página para presentar al casero o a
 * futuros compañeros (perfil, hábitos, verificaciones y reseñas). Se imprime
 * o se guarda como PDF desde el propio navegador.
 */
export default function LivingSheet() {
  const profile = useProfileStore((s) => s.profile);
  const user = useAuthStore((s) => s.user);
  const [reviews, setReviews] = useState<Review[]>([]);

  useEffect(() => {
    if (!profile) return;
    void (async () => setReviews(await getReviews(profile.id).catch(() => [])))();
  }, [profile]);

  const url = profile ? `${window.location.origin}/u/${profile.id}` : "";
  const qr = useMemo(() => {
    if (!url) return "";
    const q = qrcode(QR_TYPE, "M");
    q.addData(url);
    q.make();
    return q.createDataURL(QR_CELL, QR_MARGIN);
  }, [url]);

  if (!profile) return null;
  const seeker = one(profile.seeker_profiles);
  const avatar = profile.photos?.find((p) => p.is_avatar) ?? profile.photos?.find((p) => p.kind === "person");
  const checks = [
    { ok: Boolean(user?.emailConfirmed), label: tx("Email verificado") },
    { ok: Boolean(profile.phone_verified), label: tx("Teléfono verificado") },
    { ok: profile.id_status === "verified" || Boolean(profile.id_verified), label: tx("Identidad verificada (DNI/NIE revisado)") },
  ];
  const habits = seeker ? [
    { label: tx("Orden"), value: SCALE[seeker.tidiness] },
    { label: tx("Vida social en casa"), value: SCALE[seeker.social_life] },
    { label: tx("Horarios (1 madrugador · 5 nocturno)"), value: `${seeker.schedule}/5` },
    { label: tx("Fuma"), value: seeker.smoker ? tx("Sí") : tx("No") },
    { label: tx("Mascota"), value: seeker.accepts_pets ? tx("Tiene o quiere tener") : tx("No") },
  ] : [];

  return (
    <div className="flex flex-col gap-4">
      <div className="print:hidden">
        <PageHeader
          title={tx("Ficha de convivencia")}
          subtitle={tx("Un resumen de una página para presentarte al casero o a tus futuros compañeros. Guárdala como PDF desde «Imprimir».")}
          back="/app/settings?tab=actividad"
          backLabel={tx("Perfil")}
          actions={<Button onClick={() => window.print()}><Printer size={16} /> {tx("Imprimir o guardar PDF")}</Button>}
        />
      </div>

      <article className="card mx-auto w-full max-w-[210mm] p-8 print:max-w-none print:border-0 print:p-0 print:shadow-none">
        <header className="flex items-start gap-5 border-b border-line pb-5">
          {avatar && <img src={photoUrl(avatar.storage_path)} alt="" className="h-28 w-28 rounded-2xl object-cover" />}
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold uppercase tracking-wide text-brand-600 dark:text-brand-300">{tx("Ficha de convivencia · Convivo")}</p>
            <h1 className="mt-1 text-3xl font-extrabold">{profile.name} {profile.last_name ?? ""}</h1>
            <p className="text-muted">
              {ageFrom(profile.birth_date)} {tx("años ·")}{" "}{occupationLabel(profile.occupation)} · {profile.location}
            </p>
            {profile.role && <p className="text-sm text-muted">{roleLabel(profile.role)}</p>}
            {profile.languages && profile.languages.length > 0 && <p className="text-sm text-muted">Idiomas: {profile.languages.join(", ")}</p>}
          </div>
          {qr && <img src={qr} alt={tx("Código QR al perfil")} className="h-24 w-24" />}
        </header>

        {profile.bio && (
          <section className="mt-5">
            <h2 className="text-sm font-bold uppercase tracking-wide text-muted">{tx("Sobre mí")}</h2>
            <p className="mt-1 whitespace-pre-line">{profile.bio}</p>
          </section>
        )}

        <div className="mt-5 grid gap-5 sm:grid-cols-2 print:grid-cols-2">
          {seeker && (
            <section>
              <h2 className="text-sm font-bold uppercase tracking-wide text-muted">{tx("Lo que busco")}</h2>
              <ul className="mt-1 space-y-0.5 text-sm">
                <li>{tx("Presupuesto: hasta")}{" "}<b>{seeker.budget_max} €/mes</b></li>
                <li>Zonas: {seeker.zones.join(", ")}</li>
                <li>Entrada: {new Date(seeker.move_in_date).toLocaleDateString("es-ES")}</li>
                <li>Estancia: {stayLengthLabel(seeker.stay_length)}</li>
                {seeker.is_erasmus && <li>{tx("Estudiante Erasmus")}{seeker.semester_from ? ` (${seeker.semester_from} → ${seeker.semester_to ?? "?"})` : ""}</li>}
              </ul>
            </section>
          )}
          {habits.length > 0 && (
            <section>
              <h2 className="text-sm font-bold uppercase tracking-wide text-muted">{tx("Hábitos")}</h2>
              <ul className="mt-1 space-y-0.5 text-sm">
                {habits.map((h) => <li key={h.label}>{h.label}: <b>{h.value}</b></li>)}
              </ul>
            </section>
          )}
          <section>
            <h2 className="text-sm font-bold uppercase tracking-wide text-muted">{tx("Verificaciones")}</h2>
            <ul className="mt-1 space-y-0.5 text-sm">
              {checks.map((c) => (
                <li key={c.label} className={c.ok ? "" : "text-subtle"}>
                  <BadgeCheck size={14} className={`mr-1 inline ${c.ok ? "text-emerald-600" : "text-subtle"}`} />
                  {c.label}{c.ok ? "" : " (pendiente)"}
                </li>
              ))}
            </ul>
          </section>
          <section>
            <h2 className="text-sm font-bold uppercase tracking-wide text-muted">{tx("Valoraciones")}</h2>
            {reviews.length === 0 ? (
              <p className="mt-1 text-sm text-subtle">{tx("Aún sin reseñas.")}</p>
            ) : (
              <>
                <p className="mt-1 text-sm"><b>{(profile.rating_avg ?? 0).toFixed(1)} / 5</b> · {profile.rating_count ?? reviews.length} reseñas</p>
                <ul className="mt-1 space-y-1 text-sm">
                  {reviews.slice(0, MAX_REVIEWS).map((r) => (
                    <li key={r.id}>«{r.comment || tx("Sin comentario")}» <span className="text-subtle">— {r.reviewer_name}</span></li>
                  ))}
                </ul>
              </>
            )}
          </section>
        </div>

        <footer className="mt-6 border-t border-line pt-3 text-xs text-subtle">
          {tx("Generada el")}{" "}{new Date().toLocaleDateString("es-ES")} {tx("· Perfil público:")}{" "}{url}
        </footer>
      </article>
    </div>
  );
}
