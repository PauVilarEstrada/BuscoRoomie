import { useState, useEffect, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { AnimatePresence, motion } from "framer-motion";
import {
  MapPin, Euro, Cigarette, Sparkles, PartyPopper, ChevronDown, Check,
  Calendar, Clock, Bed, Bath, Dog, Briefcase, Home as HomeIcon, Flag, Video, Share2,
} from "lucide-react";
import type { Profile } from "../../types/db";
import { one, ageFrom } from "../../types/db";
import { photoUrl } from "../../services/profileService";
import { avatarPhoto } from "../../lib/avatar";
import { compatibility } from "../../services/matchService";
import CompatRing from "./CompatRing";
import PhotoCarousel from "../ui/PhotoCarousel";
import PresenceDot from "../ui/PresenceDot";
import Stars from "../ui/Stars";
import ProfileBadges from "./ProfileBadges";
import ResponseTime from "./ResponseTime";
import { presenceOf } from "../../lib/presence";
import { embedUrl } from "../../lib/videoEmbed";
import { roleLabel, occupationLabel, stayLengthLabel, groupStatusLabel, bedTypeLabel, PROMPT_KEYS, promptLabel } from "../../lib/labels";

/**
 * Tarjeta de perfil compartida por RoomMatch (swipe) y el Feed.
 * `me` habilita el anillo de compatibilidad y los motivos de match.
 */
export default function ProfileCard({
  profile, me, footer, expandable = false, onReport, onShare, extraAction,
}: {
  profile: Profile;
  me?: Profile | null;
  footer?: ReactNode;
  expandable?: boolean;
  onReport?: () => void;
  onShare?: () => void;
  extraAction?: { label: string; onClick: () => void };
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const seeker = one(profile.seeker_profiles);
  const provider = one(profile.provider_profiles);
  const group = one(profile.group_profiles);

  // Fotos: en anuncios de habitación primero el piso, luego la persona
  const avatar = avatarPhoto(profile.photos);
  const person = (profile.photos ?? [])
    .filter((p) => p.kind === "person")
    .sort((a, b) => Number(b.id === avatar?.id) - Number(a.id === avatar?.id) || a.position - b.position);
  const flat = (profile.photos ?? [])
    .filter((p) => p.kind === "flat")
    .sort((a, b) => a.position - b.position);
  const gallery = (provider ? [...flat, ...person] : [...person, ...flat]).map((p) => photoUrl(p.storage_path));

  const price = provider?.price;
  const budget = seeker?.budget_max ?? group?.budget_per_person;
  const zones = seeker?.zones ?? group?.zones;
  const smoker = seeker?.smoker ?? group?.smoker;
  const tidiness = seeker?.tidiness ?? provider?.tidiness ?? group?.tidiness;
  const social = seeker?.social_life ?? provider?.social_life ?? group?.social_life;

  const compat = me ? compatibility(me, profile) : null;

  // Cuenta una visita si es un anuncio de habitación (para las estadísticas)
  useEffect(() => {
    if (provider) void import("../../services/extrasService").then((m) => m.registerView(profile.id));
  }, [profile.id, provider]);

  return (
    <div className="flex h-full flex-col overflow-hidden rounded-3xl border border-zinc-200 bg-white shadow-lg dark:border-zinc-800 dark:bg-zinc-900">
      {/* Galería */}
      <div className="relative h-72 shrink-0 sm:h-80">
        <PhotoCarousel urls={gallery} alt={profile.name} />
        {/* Anillo de compatibilidad flotante */}
        {compat && (
          <motion.div
            initial={{ scale: 0, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ delay: 0.15, type: "spring", damping: 12 }}
            className="absolute top-3 right-3 z-10 grid place-items-center rounded-full bg-white/90 p-1 shadow-lg backdrop-blur dark:bg-zinc-900/90"
          >
            <CompatRing percent={compat.percent} />
          </motion.div>
        )}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 bg-gradient-to-t from-black/70 to-transparent p-4 pt-12">
          <span className="mb-1 inline-block rounded-full bg-brand-500 px-2.5 py-0.5 text-[11px] font-bold text-white">
            {profile.role ? roleLabel(profile.role) : ""}
          </span>
          <h2 className="flex items-center gap-1.5 text-xl font-bold text-white">
            {profile.name}, {ageFrom(profile.birth_date)}
            <ProfileBadges profile={profile} onDark />
          </h2>
          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
            {presenceOf(profile.last_active_at) === "now" && (
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-300">
                <PresenceDot lastActiveAt={profile.last_active_at} /> {t("pc.active_now")}
              </span>
            )}
            {(profile.rating_count ?? 0) > 0 && (
              <span className="inline-flex items-center gap-1 text-xs font-medium text-white/90">
                <Stars value={profile.rating_avg ?? 0} size={13} /> {(profile.rating_avg ?? 0).toFixed(1)}
              </span>
            )}
            {profile.squad?.members?.length ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-white/20 px-2 py-0.5 text-[11px] font-bold text-white backdrop-blur">
                {profile.squad.kind === "couple" ? "💑" : "👯"} Busca con {profile.squad.members.map((m) => m.name).join(" y ")}
              </span>
            ) : null}
          </div>
        </div>
        <div className="absolute left-3 top-3 z-10 flex gap-1.5">
          {onReport && (
            <button
              onClick={(e) => { e.stopPropagation(); onReport(); }}
              onPointerDown={(e) => e.stopPropagation()}
              aria-label={t("pc.report_profile")}
              title="Denunciar"
              className="grid h-8 w-8 place-items-center rounded-full bg-black/35 text-white/90 backdrop-blur transition hover:bg-red-500"
            >
              <Flag size={15} />
            </button>
          )}
          {onShare && (
            <button
              onClick={(e) => { e.stopPropagation(); onShare(); }}
              onPointerDown={(e) => e.stopPropagation()}
              aria-label="Compartir en un chat"
              title="Compartir en un chat"
              className="grid h-8 w-8 place-items-center rounded-full bg-black/35 text-white/90 backdrop-blur transition hover:bg-brand-600"
            >
              <Share2 size={15} />
            </button>
          )}
        </div>
      </div>

      {/* Datos */}
      <div className="flex flex-1 flex-col gap-2 p-4">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted">
          <span className="inline-flex items-center gap-1">
            <MapPin size={14} />
            {provider?.flat_location ?? (zones?.length ? zones.join(", ") : profile.location)}
          </span>
          {price != null && (
            <span className="inline-flex items-center gap-1 font-semibold text-brand-500">
              <Euro size={14} />{price}{t("pc.per_month")}
            </span>
          )}
          {budget != null && (
            <span className="inline-flex items-center gap-1">
              <Euro size={14} />{t("pc.up_to", { n: budget })}
            </span>
          )}
        </div>

        {/* Motivos de compatibilidad */}
        {compat && compat.highlights.length > 0 && (
          <div className="flex flex-wrap gap-1.5 text-[11px] font-medium">
            {compat.highlights.slice(0, 4).map((h) => (
              <span key={h.key}
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 ${
                  h.strong
                    ? "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400"
                    : "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300"
                }`}>
                <Check size={11} /> {h.label}
              </span>
            ))}
          </div>
        )}

        {/* Rasgos básicos (si no hay compat, o como complemento) */}
        {!compat && (
          <div className="flex flex-wrap gap-1.5 text-[11px] font-medium">
            {tidiness != null && (
              <span className="inline-flex items-center gap-1 rounded-full bg-zinc-100 px-2.5 py-1 dark:bg-zinc-800">
                <Sparkles size={12} /> {t("pc.order", { n: tidiness })}
              </span>
            )}
            {social != null && (
              <span className="inline-flex items-center gap-1 rounded-full bg-zinc-100 px-2.5 py-1 dark:bg-zinc-800">
                <PartyPopper size={12} /> {t("pc.social", { n: social })}
              </span>
            )}
            {smoker != null && (
              <span className="inline-flex items-center gap-1 rounded-full bg-zinc-100 px-2.5 py-1 dark:bg-zinc-800">
                <Cigarette size={12} /> {smoker ? t("pc.smoker") : t("pc.non_smoker")}
              </span>
            )}
          </div>
        )}

        {(provider?.flat_bio || profile.bio) && (
          <p className={`text-sm text-muted ${open ? "" : "line-clamp-3"}`}>
            {provider?.flat_bio || profile.bio}
          </p>
        )}

        {/* Tipo de roomie (quiz) + idiomas */}
        {(profile.roomie_type || (profile.languages && profile.languages.length > 0)) && (
          <div className="flex flex-wrap gap-1.5 text-[11px] font-medium">
            {profile.roomie_type && (
              <span className="inline-flex items-center gap-1 rounded-full bg-brand-50 px-2.5 py-1 text-brand-600 dark:bg-brand-500/10 dark:text-brand-400">
                ✨ {profile.roomie_type}
              </span>
            )}
            {profile.languages?.map((l) => (
              <span key={l} className="rounded-full bg-zinc-100 px-2.5 py-1 dark:bg-zinc-800">🗣️ {l}</span>
            ))}
          </div>
        )}

        {/* Vídeo de presentación de la persona */}
        {!provider && profile.intro_video_url && embedUrl(profile.intro_video_url) && (
          <div className="overflow-hidden rounded-xl">
            <iframe src={embedUrl(profile.intro_video_url)!} title={t("pc.intro_title")} allowFullScreen className="aspect-video w-full" loading="lazy" />
          </div>
        )}

        {/* Prompts (dan contexto extra) */}
        {profile.prompts && Object.keys(profile.prompts).length > 0 && (
          <div className="flex flex-col gap-1.5">
            {PROMPT_KEYS.filter((key) => profile.prompts?.[key]?.trim()).slice(0, open ? 5 : 2).map((key) => (
              <div key={key} className="rounded-xl bg-zinc-50 px-3 py-2 dark:bg-zinc-800/50">
                <p className="text-[11px] font-semibold text-zinc-400">{promptLabel(key)}</p>
                <p className="text-sm text-fg">{profile.prompts![key]}</p>
              </div>
            ))}
          </div>
        )}

        {/* Detalle expandible (Feed) */}
        {expandable && (
          <>
            <button
              onClick={() => setOpen((v) => !v)}
              className="mt-1 inline-flex items-center gap-1 self-start text-sm font-semibold text-brand-500"
            >
              {open ? t("pc.see_less") : t("pc.see_more")}
              <motion.span animate={{ rotate: open ? 180 : 0 }}><ChevronDown size={16} /></motion.span>
            </button>
            <AnimatePresence initial={false}>
              {open && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.25 }}
                  className="overflow-hidden"
                >
                  <div className="pt-2"><ResponseTime userId={profile.id} /></div>
                  <Details profile={profile} />
                </motion.div>
              )}
            </AnimatePresence>
          </>
        )}

        {extraAction && (
          <button onClick={extraAction.onClick}
            className="mt-2 w-full rounded-xl border border-brand-300 py-2 text-sm font-semibold text-brand-600 transition hover:bg-brand-50 dark:border-brand-500/30 dark:text-brand-400 dark:hover:bg-brand-500/10">
            {extraAction.label}
          </button>
        )}

        {footer && <div className="mt-auto pt-2">{footer}</div>}
      </div>
    </div>
  );
}

/* ---------- Detalle completo por rol ---------- */
function Details({ profile }: { profile: Profile }) {
  const { t, i18n } = useTranslation();
  const fmtDate = (d: string) => new Date(d).toLocaleDateString(i18n.language);
  const seeker = one(profile.seeker_profiles);
  const provider = one(profile.provider_profiles);
  const group = one(profile.group_profiles);

  const Row = ({ icon: Icon, children }: { icon: typeof Bed; children: ReactNode }) => (
    <div className="flex items-center gap-2 text-sm text-muted">
      <Icon size={14} className="shrink-0 text-brand-500" />
      {children}
    </div>
  );

  return (
    <div className="mt-3 grid grid-cols-1 gap-2 rounded-xl bg-zinc-50 p-3 dark:bg-zinc-800/50 sm:grid-cols-2">
      <Row icon={Briefcase}>{occupationLabel(profile.occupation)}</Row>

      {seeker && (
        <>
          <Row icon={Calendar}>{t("pc.move_in", { date: fmtDate(seeker.move_in_date) })}</Row>
          <Row icon={Clock}>{stayLengthLabel(seeker.stay_length)}</Row>
          <Row icon={Bath}>{seeker.private_bathroom ? t("pc.want_private_bath") : t("pc.shared_bath_ok")}</Row>
          <Row icon={Bed}>{seeker.furnished ? t("pc.furnished") : t("pc.unfurnished_ok")}</Row>
        </>
      )}

      {provider && (
        <>
          <Row icon={HomeIcon}>{t("pc.people_in_flat", { n: provider.total_people })}</Row>
          <Row icon={Euro}>{t("pc.deposit", { v: provider.deposit_months === 0 ? t("pc.no_deposit") : t("pc.deposit_months", { n: provider.deposit_months }) })}</Row>
          {provider.area_m2 && <Row icon={HomeIcon}>{provider.area_m2} m²</Row>}
          {provider.floor && <Row icon={HomeIcon}>{t("pc.floor", { v: provider.floor })}</Row>}
          {provider.orientation && <Row icon={HomeIcon}>{t("pc.orientation", { v: provider.orientation })}</Row>}
          {provider.energy_cert && <Row icon={Briefcase}>{t("pc.energy_cert", { v: provider.energy_cert })}</Row>}
          {provider.community_fees != null && <Row icon={Euro}>{t("pc.community", { n: provider.community_fees })}</Row>}
          {provider.available_from && <Row icon={Calendar}>{t("pc.available", { date: fmtDate(provider.available_from) })}</Row>}
          <Row icon={Bed}>{provider.bed_type ? bedTypeLabel(provider.bed_type) : t("pc.bed")}</Row>
          <Row icon={Dog}>{provider.accepts_pets ? t("pc.accepts_pets") : t("pc.no_pets")}</Row>
          <Row icon={Briefcase}>{t("pc.age_range", { min: provider.age_min, max: provider.age_max })}</Row>
          {provider.video_url && (embedUrl(provider.video_url) ? (
            <div className="col-span-full mt-1 overflow-hidden rounded-xl">
              <iframe src={embedUrl(provider.video_url)!} title={t("pc.flat_tour_title")} allowFullScreen
                className="aspect-video w-full" loading="lazy" />
            </div>
          ) : (
            <a href={provider.video_url} target="_blank" rel="noreferrer" className="col-span-full inline-flex items-center gap-2 text-sm font-medium text-brand-500 hover:underline">
              <Video size={14} /> {t("pc.see_video")}
            </a>
          ))}
          {provider.unavailable && provider.unavailable.length > 0 && (
            <div className="col-span-full">
              <p className="mb-1 text-[11px] font-semibold text-zinc-400">{t("pc.not_available")}</p>
              <div className="flex flex-wrap gap-1.5">
                {provider.unavailable.map((r, i) => (
                  <span key={i} className="rounded-full bg-red-50 px-2.5 py-1 text-[11px] font-medium text-red-500 dark:bg-red-500/10">
                    {fmtDate(r.from)} – {fmtDate(r.to)}
                  </span>
                ))}
              </div>
            </div>
          )}
          {[
            [t("pc.amn_elevator"), provider.has_elevator], [t("pc.amn_terrace"), provider.has_terrace],
            [t("pc.amn_ac"), provider.has_ac], [t("pc.amn_heating"), provider.has_heating],
            [t("pc.amn_dishwasher"), provider.has_dishwasher], [t("pc.amn_private_bath"), provider.room_has_bathroom],
          ].filter(([, v]) => v).length > 0 && (
            <div className="col-span-full flex flex-wrap gap-1.5 pt-1">
              {[
                [t("pc.amn_elevator"), provider.has_elevator], [t("pc.amn_terrace"), provider.has_terrace],
                [t("pc.amn_ac"), provider.has_ac], [t("pc.amn_heating"), provider.has_heating],
                [t("pc.amn_dishwasher"), provider.has_dishwasher], [t("pc.amn_private_bath"), provider.room_has_bathroom],
              ].filter(([, v]) => v).map(([label]) => (
                <span key={label as string} className="rounded-full bg-white px-2.5 py-1 text-[11px] font-medium dark:bg-zinc-900">
                  {label as string}
                </span>
              ))}
            </div>
          )}
        </>
      )}

      {group && (
        <>
          <Row icon={PartyPopper}>{t("pc.group_of", { n: `${group.group_size}${group.group_size >= 4 ? "+" : ""}` })}</Row>
          <Row icon={Calendar}>{t("pc.move", { date: fmtDate(group.move_date) })}</Row>
          <Row icon={HomeIcon}>{groupStatusLabel(group.status)}</Row>
          {group.expense_split && <Row icon={Euro}>{t("pc.expenses", { v: group.expense_split })}</Row>}
        </>
      )}
    </div>
  );
}
