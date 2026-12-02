import { tx } from "../lib/tx";
import { useEffect, useState } from "react";
import { useParams, Link } from "react-router";
import { MapPin, BadgeCheck } from "lucide-react";
import Logo from "../components/ui/Logo";
import Button, { ButtonLink } from "../components/ui/Button";
import Stars from "../components/ui/Stars";
import { getPublicProfile, getReviews, submitReview, canReview, type PublicProfile, type Review } from "../services/reviewService";
import { photoUrl } from "../services/profileService";
import { useAuthStore } from "../stores/authStore";
import { ageFrom } from "../types/db";
import { roleLabel } from "../lib/labels";
import { inputClass } from "../components/ui/forms";

export default function PublicProfilePage() {
  const { id } = useParams<{ id: string }>();
  const session = useAuthStore((s) => s.user);
  const [p, setP] = useState<PublicProfile | null>(null);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [sent, setSent] = useState(false);
  const [allowed, setAllowed] = useState(false);

  useEffect(() => {
    if (!id) return;
    void import("../services/visitorsService").then((m) => m.recordProfileView(id));
    Promise.all([getPublicProfile(id), getReviews(id)])
      .then(([prof, revs]) => { setP(prof); setReviews(revs); })
      .finally(() => setLoading(false));
    if (session) canReview(id).then(setAllowed).catch(() => setAllowed(false));
  }, [id, session]);

  async function send() {
    if (!id) return;
    await submitReview(id, rating, comment).catch(() => {});
    setSent(true);
    setComment("");
    getReviews(id).then(setReviews);
    getPublicProfile(id).then(setP);
  }

  if (loading) return <div className="grid min-h-dvh place-items-center"><div className="h-8 w-8 animate-spin rounded-full border-2 border-brand-500 border-t-transparent" /></div>;
  if (!p) return (
    <div className="grid min-h-dvh place-items-center px-4 text-center">
      <div><h1 className="text-2xl font-bold">{tx("Perfil no disponible")}</h1>
      <Link to="/" className="mt-4 inline-block text-brand-500 dark:text-brand-300 hover:underline">{tx("Ir a Convivo")}</Link></div>
    </div>
  );

  const photos = (p.photos ?? []).sort((a, b) => Number(b.is_avatar) - Number(a.is_avatar));

  return (
    <div className="mx-auto min-h-dvh max-w-lg px-4 py-6">
      <div className="mb-6 flex items-center justify-between">
        <Logo />
        <ButtonLink to={session ? "/app" : "/auth/register"} variant="secondary">{session ? tx("Abrir app") : tx("Únete gratis")}</ButtonLink>
      </div>

      <div className="overflow-hidden rounded-3xl border border-line bg-surface">
        <div className="relative h-64 bg-line">
          {photos[0]
            ? <img src={photoUrl(photos[0].storage_path)} alt={p.name} className="h-full w-full object-cover" />
            : <div className="grid h-full place-items-center text-5xl">🏠</div>}
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent p-4 pt-12">
            {p.role && <span className="mb-1 inline-block rounded-full bg-brand-500 px-2.5 py-0.5 text-[11px] font-bold text-white">{roleLabel(p.role as "room_seeker" | "room_provider" | "group_seeker")}</span>}
            <h1 className="flex items-center gap-1.5 text-xl font-bold text-white">
              {p.name}, {ageFrom(p.birth_date)}
              {p.phone_verified && <BadgeCheck size={18} className="text-sky-300" fill="currentColor" fillOpacity={0.25} />}
            </h1>
          </div>
        </div>
        <div className="flex flex-col gap-2 p-4">
          <span className="inline-flex items-center gap-1 text-sm text-muted"><MapPin size={14} /> {p.location}</span>
          {p.rating_count > 0 && (
            <span className="inline-flex items-center gap-2 text-sm"><Stars value={p.rating_avg} /> {p.rating_avg.toFixed(1)} · {p.rating_count} reseña{p.rating_count !== 1 ? "s" : ""}</span>
          )}
          {p.bio && <p className="text-sm text-muted">{p.bio}</p>}
        </div>
      </div>

      {/* Reseñas */}
      <h2 className="mt-8 mb-3 text-lg font-bold">{tx("Reseñas")}</h2>
      {session && !allowed && (
        <p className="rounded-xl bg-surface-2 p-4 text-sm text-muted">
          {tx("Las reseñas de Convivo son verificadas: podrás dejar una cuando hayáis conversado de verdad (al menos 3 mensajes cada uno y un día desde el match).")}
        </p>
      )}
      {session && allowed ? (
        sent ? (
          <p className="rounded-xl bg-emerald-50 p-4 text-sm text-emerald-600 dark:bg-emerald-500/10">{tx("¡Gracias por tu reseña!")}</p>
        ) : (
          <div className="rounded-2xl border border-line bg-surface p-4">
            <p className="mb-2 text-sm font-medium">{tx("Deja tu reseña verificada")}</p>
            <Stars value={rating} size={24} onChange={setRating} />
            <textarea rows={2} maxLength={150} value={comment} onChange={(e) => setComment(e.target.value)}
              placeholder={tx("Cuenta cómo fue convivir (máx. 150 caracteres)")} className={`${inputClass} mt-3`} />
            <div className="mt-1 flex items-center justify-between">
              <span className="text-xs text-subtle">{comment.length}/150</span>
              <Button onClick={send}>{tx("Publicar")}</Button>
            </div>
          </div>
        )
      ) : !session ? (
        <p className="text-sm text-muted">
          <Link to="/auth/login" className="font-semibold text-brand-500 dark:text-brand-300 hover:underline">{tx("Inicia sesión")}</Link> {tx("para dejar una reseña.")}
        </p>
      ) : null}

      <div className="mt-4 flex flex-col gap-3">
        {reviews.length === 0 && <p className="text-sm text-subtle">{tx("Todavía no hay reseñas.")}</p>}
        {reviews.map((r) => (
          <div key={r.id} className="rounded-2xl border border-line bg-surface p-4">
            <div className="flex items-center justify-between">
              <span className="font-semibold">{r.reviewer_name}</span>
              <Stars value={r.rating} size={13} />
            </div>
            {r.comment && <p className="mt-1 text-sm text-muted">{r.comment}</p>}
          </div>
        ))}
      </div>
    </div>
  );
}
