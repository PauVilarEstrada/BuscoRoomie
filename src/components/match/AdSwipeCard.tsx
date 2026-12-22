import { SITE } from "../../lib/site";
import { tx } from "../../lib/tx";
import { useState } from "react";
import { motion, useMotionValue, useTransform, type PanInfo } from "framer-motion";
import { ExternalLink, X, Heart } from "lucide-react";

/**
 * Tarjeta de PUBLICIDAD que aparece en el mazo de RoomMatch cada varios swipes.
 * Se desliza como un perfil: izquierda = descartar, derecha = abrir el anuncio
 * (la página del anunciante). Es el formato de anuncio nativo de la app.
 *
 * `ad` describe el anuncio. Mientras no haya red publicitaria real, se usa un
 * anuncio de marcador de posición; cuando la conectes, solo cambia estos datos.
 */
export interface Ad {
  title: string;
  subtitle: string;
  cta: string;
  url: string;
  gradient: string; // clases tailwind para el fondo
  emoji?: string;
}

const PLACEHOLDER_ADS: Ad[] = [
  { title: tx("Tu anuncio aquí"), subtitle: tx("Llega a miles de personas buscando piso en España"), cta: tx("Más información"), url: `mailto:${SITE.email}`, gradient: "from-indigo-500 to-violet-600", emoji: "📣" },
  { title: tx("¿Mudanza a la vista?"), subtitle: tx("Compara empresas de mudanzas cerca de ti"), cta: tx("Ver opciones"), url: `mailto:${SITE.email}`, gradient: "from-emerald-500 to-teal-600", emoji: "📦" },
  { title: tx("Seguro de hogar"), subtitle: tx("Protege tu nueva habitación desde el primer día"), cta: tx("Calcular precio"), url: `mailto:${SITE.email}`, gradient: "from-amber-500 to-orange-600", emoji: "🛡️" },
];

export function randomAd(): Ad {
  return PLACEHOLDER_ADS[Math.floor(Math.random() * PLACEHOLDER_ADS.length)];
}

export default function AdSwipeCard({ ad, onDismiss, onOpen }: {
  ad: Ad;
  onDismiss: () => void;
  onOpen: (ad: Ad) => void;
}) {
  const x = useMotionValue(0);
  const rotate = useTransform(x, [-200, 200], [-12, 12]);
  const nopeOpacity = useTransform(x, [-120, -30], [1, 0]);
  const yesOpacity = useTransform(x, [30, 120], [0, 1]);
  const [gone, setGone] = useState(false);

  function end(_: unknown, info: PanInfo) {
    if (gone) return;
    if (info.offset.x > 110) { setGone(true); onOpen(ad); }
    else if (info.offset.x < -110) { setGone(true); onDismiss(); }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur">
      <div className="w-full max-w-sm">
        <p className="mb-2 text-center text-xs font-semibold text-white/70">{tx("Publicidad · desliza para continuar")}</p>
        <motion.div
          drag="x"
          style={{ x, rotate }}
          dragConstraints={{ left: 0, right: 0 }}
          onDragEnd={end}
          animate={gone ? { x: x.get() > 0 ? 400 : -400, opacity: 0 } : {}}
          whileTap={{ cursor: "grabbing" }}
          className="relative cursor-grab overflow-hidden rounded-3xl shadow-2xl"
        >
          <div className={`flex h-[26rem] flex-col items-center justify-center bg-gradient-to-br ${ad.gradient} p-8 text-center text-white`}>
            <span className="rounded-full bg-white/20 px-3 py-1 text-[11px] font-bold uppercase tracking-wide backdrop-blur">{tx("Anuncio")}</span>
            <span className="mt-6 text-6xl">{ad.emoji ?? "📣"}</span>
            <h3 className="mt-6 text-2xl font-extrabold">{ad.title}</h3>
            <p className="mt-2 max-w-xs text-white/90">{ad.subtitle}</p>
            <span className="mt-6 inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-sm font-bold text-zinc-900">
              {ad.cta} <ExternalLink size={15} />
            </span>
          </div>
          {/* Sellos LIKE / NOPE */}
          <motion.span style={{ opacity: yesOpacity }}
            className="absolute top-6 left-6 -rotate-12 rounded-lg border-4 border-emerald-300 px-3 py-1 text-2xl font-extrabold text-emerald-300">"ABRIR"</motion.span>
          <motion.span style={{ opacity: nopeOpacity }}
            className="absolute top-6 right-6 rotate-12 rounded-lg border-4 border-red-300 px-3 py-1 text-2xl font-extrabold text-red-300">"NO"</motion.span>
        </motion.div>

        {/* Botones (alternativa al gesto) */}
        <div className="mt-5 flex items-center justify-center gap-6">
          <button onClick={onDismiss} aria-label={tx("Descartar")}
            className="grid h-14 w-14 place-items-center rounded-full bg-white text-red-500 shadow-lg transition hover:scale-105">
            <X size={26} />
          </button>
          <button onClick={() => onOpen(ad)} aria-label={tx("Abrir anuncio")}
            className="grid h-14 w-14 place-items-center rounded-full bg-white text-emerald-500 shadow-lg transition hover:scale-105">
            <Heart size={24} fill="currentColor" />
          </button>
        </div>
      </div>
    </div>
  );
}
