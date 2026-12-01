import { useEffect, useState, useCallback, useRef } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { useNavigate } from "react-router-dom";
import { motion, useMotionValue, useTransform, AnimatePresence, animate } from "framer-motion";
import { X, Heart, Flame, RotateCcw, Star, Plane, Zap, Info } from "lucide-react";
import ProfileCard from "../../components/match/ProfileCard";
import FirstSteps from "../../components/onboarding/FirstSteps";
import ReportModal from "../../components/match/ReportModal";
import ShareToChat from "../../components/chat/ShareToChat";
import Button from "../../components/ui/Button";
import Modal from "../../components/ui/Modal";
import AdSwipeCard, { randomAd, type Ad } from "../../components/match/AdSwipeCard";
import {
  fetchCandidates, swipe, undoSwipe,
  SwipeLimitError, SuperLikeLimitError, type ScoredCandidate,
} from "../../services/matchService";
import { getUsage } from "../../services/usageService";
import {
  getPassport, usePassport, clearPassport, activateBoost, getBoostState,
  BoostNotAllowedError, type PassportState, type BoostState,
} from "../../services/extrasService";
import { useProfileStore } from "../../stores/profileStore";
import { avatarUrl } from "../../lib/avatar";
import PremiumModal from "../../components/premium/PremiumModal";
import { CardSkeleton } from "../../components/ui/Skeleton";
import type { Match, Profile, Usage } from "../../types/db";

const SWIPE_THRESHOLD = 110;
const FLING_VELOCITY = 550; // px/s: un gesto rápido cuenta aunque no llegue al umbral
const ADS_EVERY = 7;

type Decision = "like" | "nope" | "superlike";

/* ---------- Tarjeta swipeable con física estilo Tinder ---------- */
function SwipeCard({
  profile, me, active, index, programmatic, onDecide, onInfo, onReport, onShare,
}: {
  profile: Profile;
  me: Profile | null;
  active: boolean;
  index: number; // 0 = arriba
  programmatic: Decision | null; // dispara salida animada desde los botones
  onDecide: (d: Decision) => void;
  onInfo: () => void;
  onReport: () => void;
  onShare: () => void;
}) {
  const { t } = useTranslation();
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const rotate = useTransform(x, [-260, 260], [-16, 16]);
  const likeOpacity = useTransform(x, [40, SWIPE_THRESHOLD], [0, 1]);
  const nopeOpacity = useTransform(x, [-SWIPE_THRESHOLD, -40], [1, 0]);
  const superOpacity = useTransform(y, [-SWIPE_THRESHOLD, -40], [1, 0]);

  // Animación de salida cuando se decide desde los botones
  useEffect(() => {
    if (!programmatic) return;
    if (programmatic === "superlike") {
      void animate(y, -700, { duration: 0.32, ease: "easeIn" });
    } else {
      void animate(x, programmatic === "like" ? 700 : -700, { duration: 0.32, ease: "easeIn" });
    }
  }, [programmatic, x, y]);

  return (
    <motion.div
      className="absolute inset-0"
      style={{
        x, y, rotate,
        zIndex: 10 - index,
        cursor: active ? "grab" : "default",
      }}
      drag={active ? true : false}
      dragSnapToOrigin
      dragElastic={0.6}
      whileDrag={{ cursor: "grabbing" }}
      onDragEnd={(_, info) => {
        const { offset, velocity } = info;
        if (offset.y < -SWIPE_THRESHOLD && Math.abs(offset.y) > Math.abs(offset.x)) {
          onDecide("superlike");
        } else if (offset.x > SWIPE_THRESHOLD || velocity.x > FLING_VELOCITY) {
          onDecide("like");
        } else if (offset.x < -SWIPE_THRESHOLD || velocity.x < -FLING_VELOCITY) {
          onDecide("nope");
        }
      }}
      initial={{ scale: 0.92, y: 24, opacity: 0 }}
      animate={{
        scale: active ? 1 : 1 - index * 0.045,
        y: active ? 0 : index * 14,
        opacity: 1,
      }}
      exit={{ opacity: 0, transition: { duration: 0.2 } }}
      transition={{ type: "spring", damping: 26, stiffness: 260 }}
    >
      <div className="relative h-full">
        <ProfileCard profile={profile} me={me} onReport={active ? onReport : undefined} onShare={active ? onShare : undefined} />
        {active && (
          <>
            <motion.span style={{ opacity: likeOpacity }}
              className="pointer-events-none absolute top-6 left-5 z-20 -rotate-12 rounded-lg border-4 border-emerald-400 px-3 py-1 text-2xl font-extrabold text-emerald-400">
              LIKE
            </motion.span>
            <motion.span style={{ opacity: nopeOpacity }}
              className="pointer-events-none absolute top-6 right-5 z-20 rotate-12 rounded-lg border-4 border-red-400 px-3 py-1 text-2xl font-extrabold text-red-400">
              NOPE
            </motion.span>
            <motion.span style={{ opacity: superOpacity }}
              className="pointer-events-none absolute bottom-24 left-1/2 z-20 -translate-x-1/2 rounded-lg border-4 border-sky-400 px-3 py-1 text-xl font-extrabold text-sky-400">
              SUPER LIKE
            </motion.span>
            {/* Botón de detalle estilo Badi */}
            <button onClick={(e) => { e.stopPropagation(); onInfo(); }} aria-label={t("rm.view_full")}
              className="absolute right-4 bottom-4 z-20 grid h-10 w-10 place-items-center rounded-full bg-white/90 text-brand-500 shadow-lg backdrop-blur dark:bg-zinc-900/90">
              <Info size={20} />
            </button>
          </>
        )}
      </div>
    </motion.div>
  );
}

/* ---------- Celebración de match ---------- */
function HeartRain() {
  return (
    <>
      {Array.from({ length: 14 }).map((_, i) => {
        const dx = (Math.random() - 0.5) * 240;
        const delay = Math.random() * 0.6;
        const dur = 1.4 + Math.random() * 0.8;
        return (
          <motion.span
            key={i}
            className="pointer-events-none absolute bottom-1/3 left-1/2 select-none text-xl"
            initial={{ opacity: 0, x: 0, y: 0, scale: 0.4 }}
            animate={{ opacity: [0, 1, 0], x: dx, y: -180 - Math.random() * 80, scale: 0.8 + Math.random() * 0.6, rotate: (Math.random() - 0.5) * 70 }}
            transition={{ duration: dur, delay, repeat: Infinity, repeatDelay: 0.4, ease: "easeOut" }}
          >
            {["❤️", "🧡", "🏠"][i % 3]}
          </motion.span>
        );
      })}
    </>
  );
}

function MatchAvatar({ url, name, from }: { url: string | null; name: string; from: "left" | "right" }) {
  return (
    <motion.div
      initial={{ x: from === "left" ? -80 : 80, opacity: 0, rotate: from === "left" ? -10 : 10 }}
      animate={{ x: 0, opacity: 1, rotate: 0 }}
      transition={{ type: "spring", damping: 14, stiffness: 180, delay: 0.1 }}
      className="h-20 w-20 overflow-hidden rounded-full border-4 border-white shadow-lg dark:border-zinc-800"
    >
      {url ? (
        <img src={url} alt={name} className="h-full w-full object-cover" />
      ) : (
        <span className="grid h-full w-full place-items-center bg-brand-50 text-2xl font-bold text-brand-500 dark:bg-brand-500/10">
          {name[0] ?? "?"}
        </span>
      )}
    </motion.div>
  );
}

/* ---------- Vista principal ---------- */
export default function RoomMatch() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const profile = useProfileStore((s) => s.profile);
  const [deck, setDeck] = useState<ScoredCandidate[]>([]);
  const [history, setHistory] = useState<ScoredCandidate[]>([]); // para rewind
  const [loading, setLoading] = useState(true);
  const [swipeCount, setSwipeCount] = useState(0);
  const [ad, setAd] = useState<Ad | null>(null);
  const [matched, setMatched] = useState<{ match: Match; other: Profile } | null>(null);
  const [usage, setUsage] = useState<Usage | null>(null);
  const [superNotice, setSuperNotice] = useState(false);
  const [showPremium, setShowPremium] = useState(false);
  const [reportTarget, setReportTarget] = useState<string | null>(null);
  const [shareTarget, setShareTarget] = useState<Profile | null>(null);
  const [programmatic, setProgrammatic] = useState<Decision | null>(null);
  const [passport, setPassport] = useState<PassportState | null>(null);
  const [passportOpen, setPassportOpen] = useState(false);
  const [boost, setBoost] = useState<BoostState | null>(null);
  const [detail, setDetail] = useState<Profile | null>(null);
  const busy = useRef(false);

  const likesLeft = usage?.likes_left ?? 99;
  const superLeft = usage?.supers_left ?? 1;

  useEffect(() => {
    if (!profile) return;
    getPassport().then((p) => {
      setPassport(p);
      fetchCandidates(profile, p.city).then(setDeck).finally(() => setLoading(false));
    });
    void getUsage().then(setUsage);
    void getBoostState().then(setBoost);
  }, [profile]);

  const CITIES = ["Madrid", "Barcelona", "Valencia", "Sevilla", "Bilbao", "Málaga", "Granada", "Pamplona", "Zaragoza"];

  async function activatePassport(city: string) {
    const ok = await usePassport(city);
    if (ok) { setPassport((p) => p && { ...p, left: p.left - 1, city }); setPassportOpen(false); if (profile) fetchCandidates(profile, city).then(setDeck); }
  }
  async function turnOffPassport() {
    await clearPassport();
    setPassport((p) => p && { ...p, city: null });
    if (profile) fetchCandidates(profile).then(setDeck);
  }
  async function doBoost() {
    // El Boost es una ventaja de los planes de pago: 1 al día
    if (!boost?.paying) { setShowPremium(true); return; }
    if (boost.used_today) return;
    try {
      const until = await activateBoost();
      setBoost({ ...boost, active_until: until, used_today: true });
    } catch (e) {
      if (e instanceof BoostNotAllowedError) setShowPremium(true);
    }
  }

  const decide = useCallback(
    async (d: Decision) => {
      if (busy.current) return;
      const top = deck[0];
      if (!top) return;
      // Límite de likes del día (según plan): el "nope" nunca se bloquea
      if (d === "like" && likesLeft <= 0) { setShowPremium(true); return; }
      // Super Like: límite según plan (reset a las 11:00)
      if (d === "superlike" && superLeft <= 0) { setSuperNotice(true); return; }
      busy.current = true;
      const liked = d !== "nope";
      const isSuper = d === "superlike";

      // Deja que la carta salga volando antes de quitarla del mazo
      setProgrammatic(d);
      setTimeout(() => {
        setDeck((deckNow) => deckNow.slice(1));
        setHistory((h) => [top, ...h].slice(0, 10));
        setProgrammatic(null);
        busy.current = false;
      }, 300);

      const count = swipeCount + 1;
      setSwipeCount(count);
      // Actualiza contadores locales de forma optimista
      setUsage((u) => u && {
        ...u,
        likes_left: liked && !isSuper ? Math.max(0, u.likes_left - 1) : u.likes_left,
        supers_left: isSuper ? Math.max(0, u.supers_left - 1) : u.supers_left,
      });
      // Anuncio-tarjeta cada 7 swipes SOLO en el plan gratuito.
      // Lite lleva anuncios (banners) pero no el anuncio al swipear: ventaja oculta.
      if (usage?.ads && profile?.plan !== "lite" && count % ADS_EVERY === 0) {
        setTimeout(() => setAd(randomAd()), 340);
      }

      try {
        const match = await swipe(top.profile.id, liked, "match", isSuper);
        if (match && match.source === "swipe") setTimeout(() => setMatched({ match, other: top.profile }), 360);
      } catch (e) {
        if (e instanceof SuperLikeLimitError) {
          setUsage((u) => u && { ...u, supers_left: 0 });
          setSuperNotice(true);
        } else if (e instanceof SwipeLimitError) {
          setUsage((u) => u && { ...u, likes_left: 0 });
          setShowPremium(true);
        }
      }
    },
    [deck, swipeCount, likesLeft, superLeft, usage]
  );

  const rewind = useCallback(async () => {
    if (busy.current || history.length === 0) return;
    const [last, ...rest] = history;
    setHistory(rest);
    setDeck((d) => [last, ...d]);
    await undoSwipe(last.profile.id).catch(() => {});
    // Recupera contadores tras deshacer (like o super like)
    void getUsage().then(setUsage);
  }, [history]);

  // Atajos de teclado (desktop): ← nope, → like, ↑ superlike, ↓ rewind
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (matched || ad || showPremium) return;
      if (e.key === "ArrowLeft") decide("nope");
      else if (e.key === "ArrowRight") decide("like");
      else if (e.key === "ArrowUp") decide("superlike");
      else if (e.key === "ArrowDown") void rewind();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [decide, rewind, matched, ad, showPremium]);

  if (loading) {
    return (
      <div className="flex flex-col items-center">
        <div className="w-full max-w-md"><CardSkeleton /></div>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center">
      <div className="w-full max-w-md"><FirstSteps /></div>
      {/* Barra superior: likes, passport y boost */}
      <div className="mb-3 flex flex-wrap items-center justify-center gap-2">
        {usage && (
          <button onClick={() => setShowPremium(true)}
            className={`rounded-full px-3 py-1 text-xs font-bold transition ${
              likesLeft <= 3 ? "bg-red-50 text-red-500 dark:bg-red-500/10" : "bg-zinc-100 text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400"
            }`}>
            🔥 {t("rm.likes_today", { n: likesLeft })}{usage.plan === "free" ? ` · ${t("rm.upgrade_plan")}` : ""}
          </button>
        )}
        {passport?.city ? (
          <button onClick={turnOffPassport}
            className="inline-flex items-center gap-1 rounded-full bg-sky-100 px-3 py-1 text-xs font-bold text-sky-600 dark:bg-sky-500/10 dark:text-sky-400">
            <Plane size={12} /> {passport.city} · {t("rm.remove")}
          </button>
        ) : (
          <button onClick={() => setPassportOpen(true)}
            className="inline-flex items-center gap-1 rounded-full bg-zinc-100 px-3 py-1 text-xs font-bold text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400">
            <Plane size={12} /> {t("match.passport")}{passport ? ` (${passport.left})` : ""}
          </button>
        )}
        {(() => {
          const active = boost?.active_until && new Date(boost.active_until) > new Date();
          const label = active ? t("rm.boost_active") : boost?.used_today ? t("rm.boost_used") : !boost?.paying ? t("rm.boost_pro") : t("match.boost");
          return (
            <button onClick={doBoost} disabled={Boolean(boost?.used_today && !active)}
              className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-bold transition ${
                active ? "bg-amber-100 text-amber-600 dark:bg-amber-500/10 dark:text-amber-400"
                  : "bg-zinc-100 text-zinc-500 disabled:opacity-50 dark:bg-zinc-800 dark:text-zinc-400"
              }`}>
              <Zap size={12} /> {label}
            </button>
          );
        })()}
      </div>

      <div className="relative h-[520px] w-full max-w-md sm:h-[560px]">
        <AnimatePresence>
          {deck.length === 0 && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}
              className="flex h-full flex-col items-center justify-center gap-4 text-center">
              <span className="grid h-16 w-16 place-items-center rounded-2xl bg-brand-50 text-brand-500 dark:bg-brand-500/10 dark:text-brand-400">
                <Flame size={30} />
              </span>
              <div>
                <h2 className="text-lg font-bold">{t("match.no_more")}</h2>
                <p className="mt-1 text-sm text-muted">
                  {t("match.no_more_hint")}
                </p>
              </div>
              <div className="flex flex-wrap justify-center gap-2">
                <Link to="/app/feed"><Button size="sm">Ver todos en Explorar</Button></Link>
                <Link to="/app/settings/preferences"><Button size="sm" variant="outline">Ampliar zonas o presupuesto</Button></Link>
              </div>
              {history.length > 0 && (
                <Button variant="ghost" size="sm" onClick={rewind}>
                  <RotateCcw size={16} /> {t("rm.undo_last")}
                </Button>
              )}
            </motion.div>
          )}
          {deck.slice(0, 3).reverse().map((c) => {
            const index = deck.slice(0, 3).indexOf(c);
            return (
              <SwipeCard
                key={c.profile.id}
                profile={c.profile}
                me={profile}
                active={c.profile.id === deck[0]?.profile.id}
                index={index}
                programmatic={c.profile.id === deck[0]?.profile.id ? programmatic : null}
                onDecide={decide}
                onInfo={() => setDetail(c.profile)}
                onReport={() => setReportTarget(c.profile.id)}
                onShare={() => setShareTarget(c.profile)}
              />
            );
          })}
        </AnimatePresence>
      </div>

      {/* Botones de acción */}
      {deck.length > 0 && (
        <div className="mt-5 flex items-center gap-4">
          <button onClick={rewind} disabled={history.length === 0} aria-label={t("match.undo")}
            className="grid h-12 w-12 place-items-center rounded-full border-2 border-amber-400 text-amber-500 transition hover:scale-110 hover:bg-amber-50 disabled:opacity-30 disabled:hover:scale-100 dark:hover:bg-amber-500/10">
            <RotateCcw size={20} strokeWidth={2.5} />
          </button>
          <button onClick={() => decide("nope")} aria-label={t("rm.nope")}
            className="grid h-14 w-14 place-items-center rounded-full border-2 border-red-400 text-red-400 transition hover:scale-110 hover:bg-red-50 dark:hover:bg-red-500/10">
            <X size={26} strokeWidth={3} />
          </button>
          <button onClick={() => decide("superlike")} aria-label={t("match.super_like")}
            className={`relative grid h-12 w-12 place-items-center rounded-full border-2 transition hover:scale-110 ${
              superLeft > 0
                ? "border-sky-400 text-sky-500 hover:bg-sky-50 dark:hover:bg-sky-500/10"
                : "border-zinc-300 text-zinc-300 dark:border-zinc-700 dark:text-zinc-600"
            }`}>
            <Star size={20} fill="currentColor" />
            {superLeft > 0 && (
              <span className="absolute -top-1 -right-1 grid h-4 min-w-4 place-items-center rounded-full bg-sky-500 px-1 text-[9px] font-bold text-white">
                {superLeft}
              </span>
            )}
          </button>
          <button onClick={() => decide("like")} aria-label={t("rm.like")}
            className="grid h-14 w-14 place-items-center rounded-full bg-gradient-to-br from-brand-400 to-brand-600 text-white shadow-lg shadow-brand-500/30 transition hover:scale-110">
            <Heart size={26} fill="currentColor" />
          </button>
        </div>
      )}

      {/* Pista de atajos (solo desktop) */}
      {deck.length > 0 && (
        <p className="mt-3 hidden text-center text-xs text-zinc-400 md:block">
          {t("rm.shortcuts")}
        </p>
      )}

      {ad && (
        <AdSwipeCard
          ad={ad}
          onDismiss={() => setAd(null)}
          onOpen={(a) => { window.open(a.url, "_blank", "noopener"); setAd(null); }}
        />
      )}

      <ReportModal targetId={reportTarget} onClose={() => setReportTarget(null)} />
      <ShareToChat profileId={shareTarget?.id ?? null} profileName={shareTarget?.name} onClose={() => setShareTarget(null)} />
      <PremiumModal open={showPremium} onClose={() => setShowPremium(false)}
        reason={likesLeft === 0 ? "limit" : undefined} />

      {/* Aviso: Super Like agotado */}
      <Modal open={superNotice} onClose={() => setSuperNotice(false)}>
        <div className="text-center">
          <motion.span
            initial={{ scale: 0, rotate: -20 }} animate={{ scale: 1, rotate: 0 }}
            transition={{ type: "spring", damping: 11 }}
            className="mx-auto mb-3 grid h-14 w-14 place-items-center rounded-2xl bg-sky-100 text-sky-500 dark:bg-sky-500/10">
            <Star size={28} fill="currentColor" />
          </motion.span>
          <h2 className="text-xl font-extrabold">{t("rm.super_used_title")}</h2>
          <p className="mt-2 text-sm text-muted">
            {t("rm.super_used_body")}
          </p>
          <Button className="mt-5 w-full" onClick={() => setSuperNotice(false)}>{t("rm.understood")}</Button>
        </div>
      </Modal>

      {/* Detalle completo del perfil (estilo Badi) */}
      <Modal open={detail !== null} onClose={() => setDetail(null)}>
        {detail && (
          <div className="-m-6 max-h-[80vh] overflow-y-auto">
            <ProfileCard profile={detail} me={profile} expandable />
            <div className="sticky bottom-0 flex gap-3 border-t border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
              <Button variant="secondary" className="flex-1" onClick={() => { setDetail(null); decide("nope"); }}>
                <X size={16} /> {t("rm.pass")}
              </Button>
              <Button className="flex-1" onClick={() => { setDetail(null); decide("like"); }}>
                <Heart size={16} fill="currentColor" /> {t("rm.like_verb")}
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Passport: buscar en otra ciudad */}
      <Modal open={passportOpen} onClose={() => setPassportOpen(false)}>
        <div className="text-center">
          <span className="mx-auto mb-3 grid h-14 w-14 place-items-center rounded-2xl bg-sky-100 text-sky-500 dark:bg-sky-500/10"><Plane size={26} /></span>
          <h2 className="text-xl font-extrabold">{t("match.passport")}</h2>
          <p className="mt-1 text-sm text-muted">
            {t("rm.passport_desc")} {t("rm.passport_left", { count: passport?.left ?? 0 })}
            {passport && !passport.paying && ` ${t("rm.passport_free")}`}
          </p>
        </div>
        {passport && passport.left > 0 ? (
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            {CITIES.map((c) => (
              <button key={c} onClick={() => activatePassport(c)}
                className="rounded-full border border-zinc-300 px-3 py-1.5 text-sm font-medium hover:border-sky-400 hover:text-sky-500 dark:border-zinc-700">
                {c}
              </button>
            ))}
          </div>
        ) : (
          <Button className="mt-4 w-full" onClick={() => { setPassportOpen(false); setShowPremium(true); }}>
            {t("rm.get_plus_pro")}
          </Button>
        )}
      </Modal>

      {/* Modal "It's a match" con celebración animada */}
      <Modal open={matched !== null} onClose={() => setMatched(null)}>
        <div className="relative overflow-hidden py-2 text-center">
          <HeartRain />
          <motion.h2
            initial={{ scale: 0.6, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: "spring", damping: 12, stiffness: 200 }}
            className="bg-gradient-to-r from-brand-400 to-brand-600 bg-clip-text text-3xl font-extrabold text-transparent"
          >
            {t("match.its_match")}
          </motion.h2>
          <div className="mt-5 flex items-center justify-center gap-3">
            <MatchAvatar url={avatarUrl(profile?.photos)} name={profile?.name ?? t("rm.you")} from="left" />
            <motion.span
              animate={{ scale: [1, 1.25, 1] }}
              transition={{ duration: 0.9, repeat: Infinity }}
              className="text-3xl"
            >
              💘
            </motion.span>
            <MatchAvatar url={avatarUrl(matched?.other.photos)} name={matched?.other.name ?? "?"} from="right" />
          </div>
          <motion.p
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.35 }}
            className="mt-4 text-sm text-muted"
          >
            {t("rm.match_body", { name: matched?.other.name })}
          </motion.p>
          <div className="mt-5 flex gap-3">
            <Button variant="secondary" className="flex-1" onClick={() => setMatched(null)}>
              {t("match.keep_looking")}
            </Button>
            <Button className="flex-1" onClick={() => navigate(`/app/messages/${matched?.match.id}`)}>
              {t("match.send_message")}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
