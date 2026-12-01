import { useState, useEffect, type ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  MapPin, Maximize2, Users, Building2, Compass, Zap, BedDouble, Bath, ChevronDown, Check,
  Calendar, Flag, Share2,
  AlertTriangle,
} from "lucide-react";
import type { Profile } from "../../types/db";
import { one } from "../../types/db";
import { photoUrl } from "../../services/profileService";
import { compatibility } from "../../services/matchService";
import { embedUrl } from "../../lib/videoEmbed";
import CompatRing from "./CompatRing";
import PhotoCarousel from "../ui/PhotoCarousel";
import Stars from "../ui/Stars";
import ProfileBadges from "./ProfileBadges";
import AvailabilityCalendar from "./AvailabilityCalendar";
import { getZonePrice, isPriceAnomalous } from "../../services/listingService";
import { listRooms } from "../../services/roomsService";
import type { Room } from "../../types/db";

/**
 * Ficha de anuncio de habitación estilo Idealista (pero minimalista/futurista):
 * cabecera de precio, specs clave en rejilla, servicios, y detalle expandible.
 * Se usa en el Feed para perfiles que ofrecen habitación.
 */
export default function ListingCard({ profile, me, footer, onReport, onShare, extraAction }: {
  profile: Profile;
  me?: Profile | null;
  footer?: ReactNode;
  onReport?: () => void;
  extraAction?: { label: string; onClick: () => void };
  onShare?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [zoneAvg, setZoneAvg] = useState<number | null>(null);
  const [suspicious, setSuspicious] = useState(false);
  const [rooms, setRooms] = useState<Room[]>([]);
  const p = one(profile.provider_profiles);
  const compat = me ? compatibility(me, profile) : null;

  useEffect(() => {
    void import("../../services/extrasService").then((m) => m.registerView(profile.id));
    void import("../../services/visitorsService").then((m) => m.recordProfileView(profile.id));
  }, [profile.id]);
  useEffect(() => {
    if (!p?.flat_location) return;
    void (async () => {
      const z = await getZonePrice(p.flat_location);
      setZoneAvg(z?.avg_price ?? null);
      setSuspicious(isPriceAnomalous(p.price, z));
    })();
  }, [p?.flat_location, p?.price]);
  useEffect(() => { listRooms(profile.id).then(setRooms).catch(() => {}); }, [profile.id]);

  if (!p) return null;

  const flat = (profile.photos ?? []).filter((x) => x.kind === "flat").sort((a, b) => a.position - b.position);
  const person = (profile.photos ?? []).filter((x) => x.kind === "person");
  const gallery = [...flat, ...person].map((x) => photoUrl(x.storage_path));

  const monthly = p.price + (p.community_fees ?? 0);

  const specs = [
    p.area_m2 ? { icon: Maximize2, label: `${p.area_m2} m²` } : null,
    { icon: Users, label: `${p.total_people} pers.` },
    p.floor ? { icon: Building2, label: p.floor } : null,
    p.orientation ? { icon: Compass, label: p.orientation } : null,
    p.energy_cert ? { icon: Zap, label: `Cert. ${p.energy_cert}` } : null,
    { icon: BedDouble, label: p.room_furnished ? "Amueblada" : "Sin amueblar" },
    p.room_has_bathroom ? { icon: Bath, label: "Baño propio" } : null,
  ].filter(Boolean) as { icon: typeof Users; label: string }[];

  const amenities = ([
    ["Ascensor", p.has_elevator], ["Terraza", p.has_terrace], ["A/C", p.has_ac],
    ["Calefacción", p.has_heating], ["Lavavajillas", p.has_dishwasher], ["Escritorio", p.room_has_desk],
  ] as [string, boolean][]).filter(([, v]) => v).map(([l]) => l);

  return (
    <div className="overflow-hidden rounded-3xl border border-line bg-white shadow-sm">
      {/* Galería */}
      <div className="relative h-56 sm:h-64">
        <PhotoCarousel urls={gallery} alt={profile.name} />
        {compat && (
          <div className="absolute top-3 right-3 z-10 grid place-items-center rounded-full bg-white/90 p-1 shadow">
            <CompatRing percent={compat.percent} size={46} />
          </div>
        )}
        <div className="absolute left-3 top-3 z-10 flex gap-1.5">
          {onReport && (
            <button onClick={onReport} aria-label="Denunciar" title="Denunciar"
              className="grid h-8 w-8 place-items-center rounded-full bg-black/35 text-white/90 backdrop-blur hover:bg-red-500">
              <Flag size={14} />
            </button>
          )}
          {onShare && (
            <button onClick={onShare} aria-label="Compartir en un chat" title="Compartir en un chat"
              className="grid h-8 w-8 place-items-center rounded-full bg-black/35 text-white/90 backdrop-blur hover:bg-brand-600">
              <Share2 size={14} />
            </button>
          )}
        </div>
      </div>

      <div className="p-4">
        {/* Cabecera de precio */}
        <div className="flex items-end justify-between">
          <div>
            <p className="flex items-center gap-2 text-2xl font-extrabold text-brand-500">
              {p.price} <span className="text-base font-semibold">€/mes</span>
              {p.prev_price && p.prev_price > p.price && (
                <span className="rounded-md bg-emerald-100 px-1.5 py-0.5 text-[11px] font-bold text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400">
                  ↓ antes {p.prev_price} €
                </span>
              )}
            </p>
            <p className="text-xs text-subtle">
              {p.bills_included ? "Gastos incluidos" : "Gastos aparte"}
              {p.community_fees ? ` · comunidad ${p.community_fees} €` : ""}
              {!p.bills_included && p.community_fees ? ` · total ~${monthly} €` : ""}
            </p>
            {suspicious && (
              <p role="note" className="mt-1 flex items-start gap-1.5 rounded-lg bg-amber-50 px-2 py-1.5 text-xs font-medium text-amber-900 dark:bg-amber-500/10 dark:text-amber-200">
                <AlertTriangle size={14} className="mt-px shrink-0" />
                Precio muy por debajo de la zona. Visita el piso antes de pagar nada y no envíes dinero por adelantado.
              </p>
            )}
            {zoneAvg && !suspicious && (
              <p className={`text-xs font-medium ${p.price < zoneAvg ? "text-emerald-500" : p.price > zoneAvg * 1.15 ? "text-red-500" : "text-subtle"}`}>
                {p.price < zoneAvg ? "💚 Por debajo de" : p.price > zoneAvg * 1.15 ? "Por encima de" : "En línea con"} la media de la zona ({zoneAvg} €)
              </p>
            )}
          </div>
          {p.deposit_months > 0 && (
            <span className="rounded-lg bg-surface-2 px-2 py-1 text-[11px] font-semibold text-muted">
              Fianza {p.deposit_months} {p.deposit_months === 1 ? "mes" : "meses"}
            </span>
          )}
        </div>

        {/* Nombre + ubicación + rating */}
        <div className="mt-2 flex items-center gap-2">
          <span className="inline-flex items-center gap-1 text-sm text-muted">
            <MapPin size={14} /> {p.flat_location}
          </span>
          <ProfileBadges profile={profile} />
          {(profile.rating_count ?? 0) > 0 && <span className="inline-flex items-center gap-1 text-xs"><Stars value={profile.rating_avg ?? 0} size={12} /> {(profile.rating_avg ?? 0).toFixed(1)}</span>}
        </div>

        {/* Specs clave en rejilla */}
        <div className="mt-3 flex flex-wrap gap-2">
          {specs.map((s) => (
            <span key={s.label} className="inline-flex items-center gap-1.5 rounded-lg bg-surface-2 px-2.5 py-1.5 text-xs font-medium">
              <s.icon size={13} className="text-brand-500" /> {s.label}
            </span>
          ))}
        </div>
        {/* Etiquetas destacadas */}
        {(p.lgbt_friendly || p.has_couple || p.short_term || p.home_language) && (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {p.lgbt_friendly && <span className="rounded-full bg-fuchsia-50 px-2.5 py-1 text-[11px] font-medium text-fuchsia-600 dark:bg-fuchsia-500/10 dark:text-fuchsia-400">🏳️‍🌈 LGTBI-friendly</span>}
            {p.has_couple && <span className="rounded-full bg-surface-2 px-2.5 py-1 text-[11px] font-medium">👫 Ya vive una pareja</span>}
            {p.short_term && <span className="rounded-full bg-surface-2 px-2.5 py-1 text-[11px] font-medium">📅 Temporada</span>}
            {p.home_language && <span className="rounded-full bg-surface-2 px-2.5 py-1 text-[11px] font-medium">🗣️ {p.home_language}</span>}
          </div>
        )}

        {/* Disponibilidad */}
        {p.available_from && (
          <p className="mt-2 inline-flex items-center gap-1 text-xs text-muted">
            <Calendar size={12} /> Disponible desde {new Date(p.available_from).toLocaleDateString("es-ES")}
          </p>
        )}

        {/* Habitaciones del piso (si hay más de una) */}
        {rooms.length > 0 && (
          <div className="mt-3 space-y-1.5">
            <p className="text-[11px] font-semibold text-subtle">Habitaciones</p>
            {rooms.map((r) => (
              <div key={r.id} className={`flex items-center justify-between rounded-xl border px-3 py-2 text-sm ${
                r.status === "alquilada"
                  ? "border-line bg-surface-2 opacity-60/40"
                  : "border-line"}`}>
                <span className="min-w-0">
                  <span className="font-semibold">{r.name}</span>
                  {r.description && <span className="ml-1 text-xs text-subtle">· {r.description}</span>}
                </span>
                <span className="flex shrink-0 items-center gap-2">
                  <span className="font-bold text-brand-500">{r.price} €</span>
                  {r.status === "alquilada" ? (
                    <span className="rounded-full bg-zinc-200 px-2 py-0.5 text-[10px] font-bold text-muted dark:bg-zinc-700 dark:text-zinc-300">Alquilada</span>
                  ) : (
                    <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400">Disponible</span>
                  )}
                </span>
              </div>
            ))}
          </div>
        )}

        {/* Bio */}
        {p.flat_bio && <p className={`mt-2 text-sm text-muted ${open ? "" : "line-clamp-2"}`}>{p.flat_bio}</p>}

        {/* Ver más: servicios, vídeo, disponibilidad */}
        <button onClick={() => setOpen((v) => !v)} className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-brand-500">
          {open ? "Ver menos" : "Ver más"}
          <motion.span animate={{ rotate: open ? 180 : 0 }}><ChevronDown size={16} /></motion.span>
        </button>
        <AnimatePresence initial={false}>
          {open && (
            <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
              {amenities.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {amenities.map((a) => (
                    <span key={a} className="inline-flex items-center gap-1 rounded-full bg-brand-50 px-2.5 py-1 text-[11px] font-medium text-brand-600 dark:bg-brand-500/10 dark:text-brand-400">
                      <Check size={11} /> {a}
                    </span>
                  ))}
                </div>
              )}
              {compat && compat.highlights.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {compat.highlights.slice(0, 4).map((h) => (
                    <span key={h.key} className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-medium text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400">
                      <Check size={11} /> {h.label}
                    </span>
                  ))}
                </div>
              )}
              {p.video_url && embedUrl(p.video_url) && (
                <div className="mt-3 overflow-hidden rounded-xl">
                  <iframe src={embedUrl(p.video_url)!} title="Tour" allowFullScreen className="aspect-video w-full" loading="lazy" />
                </div>
              )}
              {((p.unavailable && p.unavailable.length > 0) || p.available_from) && (
                <div className="mt-3">
                  <p className="mb-1 text-[11px] font-semibold text-subtle">Disponibilidad</p>
                  <AvailabilityCalendar availableFrom={p.available_from} unavailable={p.unavailable ?? []} />
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        {extraAction && (
          <button onClick={extraAction.onClick}
            className="mt-3 w-full rounded-xl border border-brand-300 py-2 text-sm font-semibold text-brand-600 transition hover:bg-brand-50 dark:border-brand-500/30 dark:text-brand-400 dark:hover:bg-brand-500/10">
            {extraAction.label}
          </button>
        )}
        {footer && <div className="pt-3">{footer}</div>}
      </div>
    </div>
  );
}
