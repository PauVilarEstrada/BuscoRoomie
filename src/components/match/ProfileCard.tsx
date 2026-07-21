import { useState, useEffect, type ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  MapPin, Euro, Cigarette, Sparkles, PartyPopper, ChevronDown, Check,
  Calendar, Clock, Bed, Bath, Dog, Briefcase, Home as HomeIcon, Flag, Video,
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
import { ROLE_LABELS, OCCUPATIONS, STAY_LENGTHS, GROUP_STATUS, PROMPTS } from "../../lib/labels";

/**
 * Tarjeta de perfil compartida por RoomMatch (swipe) y el Feed.
 * `me` habilita el anillo de compatibilidad y los motivos de match.
 */
export default function ProfileCard({
  profile, me, footer, expandable = false, onReport, extraAction,
}: {
  profile: Profile;
  me?: Profile | null;
  footer?: ReactNode;
  expandable?: boolean;
  onReport?: () => void;
  extraAction?: { label: string; onClick: () => void };
}) {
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
            {profile.role ? ROLE_LABELS[profile.role] : ""}
          </span>
          <h2 className="flex items-center gap-1.5 text-xl font-bold text-white">
            {profile.name}, {ageFrom(profile.birth_date)}
            <ProfileBadges profile={profile} onDark />
          </h2>
          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
            {presenceOf(profile.last_active_at) === "now" && (
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-300">
                <PresenceDot lastActiveAt={profile.last_active_at} /> Activo ahora
              </span>
            )}
            {(profile.rating_count ?? 0) > 0 && (
              <span className="inline-flex items-center gap-1 text-xs font-medium text-white/90">
                <Stars value={profile.rating_avg ?? 0} size={13} /> {(profile.rating_avg ?? 0).toFixed(1)}
              </span>
            )}
            {profile.partner_name && (
              <span className="inline-flex items-center gap-1 rounded-full bg-white/20 px-2 py-0.5 text-[11px] font-bold text-white backdrop-blur">
                💑 En pareja con {profile.partner_name}
              </span>
            )}
          </div>
        </div>
        {onReport && (
          <button
            onClick={(e) => { e.stopPropagation(); onReport(); }}
            aria-label="Reportar perfil"
            className="absolute top-3 left-3 z-10 grid h-8 w-8 place-items-center rounded-full bg-black/35 text-white/90 backdrop-blur transition hover:bg-red-500"
          >
            <Flag size={15} />
          </button>
        )}
      </div>

      {/* Datos */}
      <div className="flex flex-1 flex-col gap-2 p-4">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-zinc-600 dark:text-zinc-400">
          <span className="inline-flex items-center gap-1">
            <MapPin size={14} />
            {provider?.flat_location ?? (zones?.length ? zones.join(", ") : profile.location)}
          </span>
          {price != null && (
            <span className="inline-flex items-center gap-1 font-semibold text-brand-500">
              <Euro size={14} />{price}/mes
            </span>
          )}
          {budget != null && (
            <span className="inline-flex items-center gap-1">
              <Euro size={14} />hasta {budget}/mes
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
                <Sparkles size={12} /> Orden {tidiness}/5
              </span>
            )}
            {social != null && (
              <span className="inline-flex items-center gap-1 rounded-full bg-zinc-100 px-2.5 py-1 dark:bg-zinc-800">
                <PartyPopper size={12} /> Social {social}/5
              </span>
            )}
            {smoker != null && (
              <span className="inline-flex items-center gap-1 rounded-full bg-zinc-100 px-2.5 py-1 dark:bg-zinc-800">
                <Cigarette size={12} /> {smoker ? "Fumador/a" : "No fuma"}
              </span>
            )}
          </div>
        )}

        {(provider?.flat_bio || profile.bio) && (
          <p className={`text-sm text-zinc-600 dark:text-zinc-400 ${open ? "" : "line-clamp-3"}`}>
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
            <iframe src={embedUrl(profile.intro_video_url)!} title="Presentación" allowFullScreen className="aspect-video w-full" loading="lazy" />
          </div>
        )}

        {/* Prompts (dan contexto extra) */}
        {profile.prompts && Object.keys(profile.prompts).length > 0 && (
          <div className="flex flex-col gap-1.5">
            {PROMPTS.filter((p) => profile.prompts?.[p.key]?.trim()).slice(0, open ? 5 : 2).map((p) => (
              <div key={p.key} className="rounded-xl bg-zinc-50 px-3 py-2 dark:bg-zinc-800/50">
                <p className="text-[11px] font-semibold text-zinc-400">{p.label}</p>
                <p className="text-sm text-zinc-700 dark:text-zinc-300">{profile.prompts![p.key]}</p>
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
              {open ? "Ver menos" : "Ver más detalles"}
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
  const seeker = one(profile.seeker_profiles);
  const provider = one(profile.provider_profiles);
  const group = one(profile.group_profiles);

  const Row = ({ icon: Icon, children }: { icon: typeof Bed; children: ReactNode }) => (
    <div className="flex items-center gap-2 text-sm text-zinc-600 dark:text-zinc-400">
      <Icon size={14} className="shrink-0 text-brand-500" />
      {children}
    </div>
  );

  return (
    <div className="mt-3 grid grid-cols-1 gap-2 rounded-xl bg-zinc-50 p-3 dark:bg-zinc-800/50 sm:grid-cols-2">
      <Row icon={Briefcase}>{OCCUPATIONS[profile.occupation]}</Row>

      {seeker && (
        <>
          <Row icon={Calendar}>Entrada: {new Date(seeker.move_in_date).toLocaleDateString("es-ES")}</Row>
          <Row icon={Clock}>{STAY_LENGTHS[seeker.stay_length]}</Row>
          <Row icon={Bath}>{seeker.private_bathroom ? "Quiere baño privado" : "Baño compartido ok"}</Row>
          <Row icon={Bed}>{seeker.furnished ? "Amueblada" : "Sin amueblar ok"}</Row>
        </>
      )}

      {provider && (
        <>
          <Row icon={HomeIcon}>{provider.total_people} personas en el piso</Row>
          <Row icon={Euro}>Fianza: {provider.deposit_months === 0 ? "sin fianza" : `${provider.deposit_months} mes(es)`}</Row>
          {provider.area_m2 && <Row icon={HomeIcon}>{provider.area_m2} m²</Row>}
          {provider.floor && <Row icon={HomeIcon}>Planta: {provider.floor}</Row>}
          {provider.orientation && <Row icon={HomeIcon}>Orientación: {provider.orientation}</Row>}
          {provider.energy_cert && <Row icon={Briefcase}>Cert. energético: {provider.energy_cert}</Row>}
          {provider.community_fees != null && <Row icon={Euro}>Comunidad: {provider.community_fees} €/mes</Row>}
          {provider.available_from && <Row icon={Calendar}>Disponible: {new Date(provider.available_from).toLocaleDateString("es-ES")}</Row>}
          <Row icon={Bed}>{provider.bed_type ?? "Cama"}</Row>
          <Row icon={Dog}>{provider.accepts_pets ? "Acepta mascotas" : "Sin mascotas"}</Row>
          <Row icon={Briefcase}>Edad: {provider.age_min}-{provider.age_max} años</Row>
          {provider.video_url && (embedUrl(provider.video_url) ? (
            <div className="col-span-full mt-1 overflow-hidden rounded-xl">
              <iframe src={embedUrl(provider.video_url)!} title="Tour del piso" allowFullScreen
                className="aspect-video w-full" loading="lazy" />
            </div>
          ) : (
            <a href={provider.video_url} target="_blank" rel="noreferrer" className="col-span-full inline-flex items-center gap-2 text-sm font-medium text-brand-500 hover:underline">
              <Video size={14} /> Ver vídeo / tour del piso
            </a>
          ))}
          {provider.unavailable && provider.unavailable.length > 0 && (
            <div className="col-span-full">
              <p className="mb-1 text-[11px] font-semibold text-zinc-400">No disponible</p>
              <div className="flex flex-wrap gap-1.5">
                {provider.unavailable.map((r, i) => (
                  <span key={i} className="rounded-full bg-red-50 px-2.5 py-1 text-[11px] font-medium text-red-500 dark:bg-red-500/10">
                    {new Date(r.from).toLocaleDateString("es-ES")} – {new Date(r.to).toLocaleDateString("es-ES")}
                  </span>
                ))}
              </div>
            </div>
          )}
          {[
            ["Ascensor", provider.has_elevator], ["Terraza", provider.has_terrace],
            ["A/C", provider.has_ac], ["Calefacción", provider.has_heating],
            ["Lavavajillas", provider.has_dishwasher],
          ].filter(([, v]) => v).length > 0 && (
            <div className="col-span-full flex flex-wrap gap-1.5 pt-1">
              {[
                ["Ascensor", provider.has_elevator], ["Terraza", provider.has_terrace],
                ["A/C", provider.has_ac], ["Calefacción", provider.has_heating],
                ["Lavavajillas", provider.has_dishwasher], ["Baño privado", provider.room_has_bathroom],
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
          <Row icon={PartyPopper}>Grupo de {group.group_size}{group.group_size >= 4 ? "+" : ""}</Row>
          <Row icon={Calendar}>Mudanza: {new Date(group.move_date).toLocaleDateString("es-ES")}</Row>
          <Row icon={HomeIcon}>{GROUP_STATUS[group.status]}</Row>
          {group.expense_split && <Row icon={Euro}>Gastos: {group.expense_split}</Row>}
        </>
      )}
    </div>
  );
}
