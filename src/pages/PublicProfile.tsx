import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { MapPin, BadgeCheck } from "lucide-react";
import Logo from "../components/ui/Logo";
import Button from "../components/ui/Button";
import Stars from "../components/ui/Stars";
import { getPublicProfile, getReviews, submitReview, canReview, type PublicProfile, type Review } from "../services/reviewService";
import { photoUrl } from "../services/profileService";
import { useAuthStore } from "../stores/authStore";
import { ageFrom } from "../types/db";
import { roleLabel } from "../lib/labels";
import { inputClass } from "../components/ui/forms";

export default function PublicProfilePage() {
  const { id } = useParams<{ id: string }>();
  const { session } = useAuthStore();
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
      <div><h1 className="text-2xl font-bold">Perfil no disponible</h1>
      <Link to="/" className="mt-4 inline-block text-brand-500 hover:underline">Ir a BuscoRoomie</Link></div>
    </div>
  );

  const photos = (p.photos ?? []).sort((a, b) => Number(b.is_avatar) - Number(a.is_avatar));

  return (
    <div className="mx-auto min-h-dvh max-w-lg px-4 py-6">
      <div className="mb-6 flex items-center justify-between">
        <Logo />
        <Link to={session ? "/app" : "/auth/register"}>
          <Button variant="secondary">{session ? "Abrir app" : "Únete gratis"}</Button>
        </Link>
      </div>

      <div className="overflow-hidden rounded-3xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
        <div className="relative h-64 bg-zinc-200 dark:bg-zinc-800">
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
          <span className="inline-flex items-center gap-1 text-sm text-zinc-500 dark:text-zinc-400"><MapPin size={14} /> {p.location}</span>
          {p.rating_count > 0 && (
            <span className="inline-flex items-center gap-2 text-sm"><Stars value={p.rating_avg} /> {p.rating_avg.toFixed(1)} · {p.rating_count} reseña{p.rating_count !== 1 ? "s" : ""}</span>
          )}
          {p.bio && <p className="text-sm text-zinc-600 dark:text-zinc-400">{p.bio}</p>}
        </div>
      </div>

      {/* Reseñas */}
      <h2 className="mt-8 mb-3 text-lg font-bold">Reseñas</h2>
      {session && !allowed && (
        <p className="rounded-xl bg-zinc-50 p-4 text-sm text-zinc-500 dark:bg-zinc-800/50 dark:text-zinc-400">
          Solo puedes reseñar a alguien con quien hayas hecho match o hablado por el chat.
        </p>
      )}
      {session && allowed ? (
        sent ? (
          <p className="rounded-xl bg-emerald-50 p-4 text-sm text-emerald-600 dark:bg-emerald-500/10">¡Gracias por tu reseña!</p>
        ) : (
          <div className="rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
            <p className="mb-2 text-sm font-medium">Deja tu reseña</p>
            <Stars value={rating} size={24} onChange={setRating} />
            <textarea rows={2} maxLength={150} value={comment} onChange={(e) => setComment(e.target.value)}
              placeholder="Cuenta cómo fue convivir (máx. 150 caracteres)" className={`${inputClass} mt-3`} />
            <div className="mt-1 flex items-center justify-between">
              <span className="text-xs text-zinc-400">{comment.length}/150</span>
              <Button onClick={send}>Publicar</Button>
            </div>
          </div>
        )
      ) : !session ? (
        <p className="text-sm text-zinc-500 dark:text-zinc-400">
          <Link to="/auth/login" className="font-semibold text-brand-500 hover:underline">Inicia sesión</Link> para dejar una reseña.
        </p>
      ) : null}

      <div className="mt-4 flex flex-col gap-3">
        {reviews.length === 0 && <p className="text-sm text-zinc-400">Todavía no hay reseñas.</p>}
        {reviews.map((r) => (
          <div key={r.id} className="rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="flex items-center justify-between">
              <span className="font-semibold">{r.reviewer_name}</span>
              <Stars value={r.rating} size={13} />
            </div>
            {r.comment && <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">{r.comment}</p>}
          </div>
        ))}
      </div>
    </div>
  );
}
