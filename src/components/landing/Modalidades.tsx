import { tx } from "../../lib/tx";
import { useState } from "react";

import { AnimatePresence, motion } from "framer-motion";
import {
  Search, DoorOpen, Users, Check, ArrowRight, type LucideIcon,
} from "lucide-react";
import { ButtonLink } from "../ui/Button";

interface Modalidad {
  id: string;
  icon: LucideIcon;
  title: string;
  tagline: string;
  color: string; // gradiente tailwind
  fill: string[]; // qué rellenas
  match: string; // con quién haces match
  perks: string[];
  example: { name: string; line1: string; line2: string; badge: string };
}

const MODALIDADES: Modalidad[] = [
  {
    id: "seeker",
    icon: Search,
    title: tx("Busco habitación"),
    tagline: tx("Encuentra tu sitio en un piso que ya existe"),
    color: "from-brand-400 to-brand-600",
    fill: [
      tx("Presupuesto máximo y zonas donde buscas"),
      tx("Fecha de entrada y duración de la estancia"),
      tx("Requisitos: baño privado, amueblada, mascotas…"),
      tx("Cómo eres conviviendo: orden, vida social, horarios y tabaco"),
    ],
    match: tx("Con quien ofrece habitación y con grupos que buscan gente."),
    perks: [
      tx("Swipeas habitaciones reales ordenadas por afinidad"),
      tx("Solo ves lo que entra en tu presupuesto y zona"),
      tx("Tu perfil llega directo a quien ofrece la habitación"),
    ],
    example: { name: tx("Laura, 24"), line1: tx("Busca en Gràcia · hasta 450 €"), line2: tx("Ordenada · no fuma · teletrabajo"), badge: tx("92% compatible") },
  },
  {
    id: "provider",
    icon: DoorOpen,
    title: tx("Ofrezco habitación"),
    tagline: tx("Publica tu habitación y elige a quién quieres"),
    color: "from-emerald-400 to-emerald-600",
    fill: [
      tx("Ubicación, precio, fianza y gastos"),
      tx("Fotos del piso y de la habitación"),
      tx("Características: ascensor, terraza, A/C, baño propio…"),
      tx("Filtros de tu roomie ideal: edad, ocupación, parejas, mascotas, tabaco"),
    ],
    match: tx("Con las personas que buscan habitación y encajan con tus filtros."),
    perks: [
      tx("Apareces en el mapa con tu precio y fotos"),
      tx("Solo hablas con gente que cumple tus requisitos"),
      tx("Defines el ambiente del piso con sliders de convivencia"),
    ],
    example: { name: tx("Piso en Sants"), line1: tx("420 €/mes · gastos incluidos"), line2: tx("Ascensor · terraza · amueblada"), badge: tx("Nuevo") },
  },
  {
    id: "group",
    icon: Users,
    title: tx("Busco grupo para alquilar"),
    tagline: tx("Sin piso y sin roomies: formad equipo desde cero"),
    color: "from-violet-400 to-violet-600",
    fill: [
      tx("Presupuesto por persona y zonas objetivo"),
      tx("Tamaño del grupo que quieres formar (2, 3, 4+)"),
      tx("Si ya tenéis pisos fichados o empezáis de cero"),
      tx("Compatibilidad: limpieza, vida social, mascotas y reparto de gastos"),
    ],
    match: tx("Con otros grupos y con personas que buscan habitación."),
    perks: [
      tx("Formáis el grupo antes de buscar piso juntos"),
      tx("Match entre gente con el mismo presupuesto y zona"),
      tx("Acordáis convivencia y gastos desde el minuto uno"),
    ],
    example: { name: tx("Grupo de 3"), line1: tx("Valencia · 350 €/persona"), line2: tx("Desde cero · sociables · pet-friendly"), badge: tx("88% compatible") },
  },
];

export default function Modalidades() {
  const [active, setActive] = useState(0);
  const m = MODALIDADES[active];

  return (
    <div>
      {/* Selector */}
      <div className="mb-6 flex flex-col gap-2 sm:flex-row sm:justify-center">
        {MODALIDADES.map((mod, i) => (
          <button
            key={mod.id}
            onClick={() => setActive(i)}
            className={`relative flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition ${
              i === active
                ? "text-white"
                : "text-muted hover:bg-zinc-100 dark:hover:bg-zinc-800"
            }`}
          >
            {i === active && (
              <motion.span
                layoutId="modalidad-pill"
                className={`absolute inset-0 -z-10 rounded-xl bg-gradient-to-r ${mod.color}`}
                transition={{ type: "spring", damping: 26, stiffness: 300 }}
              />
            )}
            <mod.icon size={18} />
            {mod.title}
          </button>
        ))}
      </div>

      {/* Contenido animado */}
      <AnimatePresence mode="wait">
        <motion.div
          key={m.id}
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -16 }}
          transition={{ duration: 0.3 }}
          className="grid items-center gap-8 rounded-3xl border border-line bg-surface p-6 sm:p-8 md:grid-cols-2"
        >
          {/* Texto */}
          <div>
            <span className={`inline-flex items-center gap-2 rounded-full bg-gradient-to-r ${m.color} px-3 py-1 text-xs font-bold text-white`}>
              <m.icon size={13} /> {m.title}
            </span>
            <h3 className="mt-3 text-2xl font-bold">{m.tagline}</h3>

            <p className="mt-5 text-xs font-bold uppercase tracking-wider text-subtle">{tx("Qué rellenas")}</p>
            <ul className="mt-2 flex flex-col gap-1.5">
              {m.fill.map((f) => (
                <li key={f} className="flex items-start gap-2 text-sm text-muted">
                  <Check size={15} className="mt-0.5 shrink-0 text-brand-500 dark:text-brand-300" /> {f}
                </li>
              ))}
            </ul>

            <div className="mt-5 rounded-xl bg-surface-2 p-3 text-sm">
              <span className="font-semibold">{tx("Haces match:")}{" "}</span>
              <span className="text-muted">{m.match}</span>
            </div>

            <div className="mt-5 flex flex-wrap gap-2">
              {m.perks.map((p) => (
                <span key={p} className="rounded-full bg-brand-50 px-3 py-1 text-xs font-medium text-brand-600 dark:bg-brand-500/10 dark:text-brand-400">
                  {p}
                </span>
              ))}
            </div>

            <ButtonLink to="/auth/register" className="mt-6 gap-2">
                {tx("Empezar con esta modalidad")}{" "}<ArrowRight size={16} />
              </ButtonLink>
          </div>

          {/* Tarjeta de ejemplo */}
          <div className="flex justify-center">
            <motion.div
              initial={{ scale: 0.9, rotate: -3 }}
              animate={{ scale: 1, rotate: 0 }}
              transition={{ type: "spring", damping: 16 }}
              className="w-60 overflow-hidden rounded-3xl border border-line bg-surface shadow-xl"
            >
              <div className={`flex h-40 items-end bg-gradient-to-br ${m.color} p-4`}>
                <div>
                  <span className="rounded-full bg-white/25 px-2 py-0.5 text-[10px] font-bold text-white backdrop-blur">
                    {m.example.badge}
                  </span>
                  <p className="mt-1 font-bold text-white">{m.example.name}</p>
                </div>
              </div>
              <div className="p-4">
                <p className="text-sm font-medium">{m.example.line1}</p>
                <p className="mt-0.5 text-xs text-muted">{m.example.line2}</p>
                <div className="mt-3 flex gap-2">
                  <span className="grid h-9 flex-1 place-items-center rounded-lg border-2 border-red-300 text-red-400">✕</span>
                  <span className={`grid h-9 flex-1 place-items-center rounded-lg bg-gradient-to-r ${m.color} text-white`}>♥</span>
                </div>
              </div>
            </motion.div>
          </div>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
