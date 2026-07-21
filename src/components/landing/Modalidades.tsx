import { useState } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import {
  Search, DoorOpen, Users, Check, ArrowRight, type LucideIcon,
} from "lucide-react";
import Button from "../ui/Button";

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
    title: "Busco habitación",
    tagline: "Encuentra tu sitio en un piso que ya existe",
    color: "from-brand-400 to-brand-600",
    fill: [
      "Presupuesto máximo y zonas donde buscas",
      "Fecha de entrada y duración de la estancia",
      "Requisitos: baño privado, amueblada, mascotas…",
      "Cómo eres conviviendo: orden, vida social, horarios y tabaco",
    ],
    match: "Con quien ofrece habitación y con grupos que buscan gente.",
    perks: [
      "Swipeas habitaciones reales ordenadas por afinidad",
      "Solo ves lo que entra en tu presupuesto y zona",
      "Tu perfil llega directo a quien ofrece la habitación",
    ],
    example: { name: "Laura, 24", line1: "Busca en Gràcia · hasta 450 €", line2: "Ordenada · no fuma · teletrabajo", badge: "92% compatible" },
  },
  {
    id: "provider",
    icon: DoorOpen,
    title: "Ofrezco habitación",
    tagline: "Publica tu habitación y elige a quién quieres",
    color: "from-emerald-400 to-emerald-600",
    fill: [
      "Ubicación, precio, fianza y gastos",
      "Fotos del piso y de la habitación",
      "Características: ascensor, terraza, A/C, baño propio…",
      "Filtros de tu roomie ideal: edad, ocupación, parejas, mascotas, tabaco",
    ],
    match: "Con las personas que buscan habitación y encajan con tus filtros.",
    perks: [
      "Apareces en el mapa con tu precio y fotos",
      "Solo hablas con gente que cumple tus requisitos",
      "Defines el ambiente del piso con sliders de convivencia",
    ],
    example: { name: "Piso en Sants", line1: "420 €/mes · gastos incluidos", line2: "Ascensor · terraza · amueblada", badge: "Nuevo" },
  },
  {
    id: "group",
    icon: Users,
    title: "Busco grupo para alquilar",
    tagline: "Sin piso y sin roomies: formad equipo desde cero",
    color: "from-violet-400 to-violet-600",
    fill: [
      "Presupuesto por persona y zonas objetivo",
      "Tamaño del grupo que quieres formar (2, 3, 4+)",
      "Si ya tenéis pisos fichados o empezáis de cero",
      "Compatibilidad: limpieza, vida social, mascotas y reparto de gastos",
    ],
    match: "Con otros grupos y con personas que buscan habitación.",
    perks: [
      "Formáis el grupo antes de buscar piso juntos",
      "Match entre gente con el mismo presupuesto y zona",
      "Acordáis convivencia y gastos desde el minuto uno",
    ],
    example: { name: "Grupo de 3", line1: "Valencia · 350 €/persona", line2: "Desde cero · sociables · pet-friendly", badge: "88% compatible" },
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
                : "text-zinc-500 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800"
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
          className="grid items-center gap-8 rounded-3xl border border-zinc-200 bg-white p-6 sm:p-8 md:grid-cols-2 dark:border-zinc-800 dark:bg-zinc-900"
        >
          {/* Texto */}
          <div>
            <span className={`inline-flex items-center gap-2 rounded-full bg-gradient-to-r ${m.color} px-3 py-1 text-xs font-bold text-white`}>
              <m.icon size={13} /> {m.title}
            </span>
            <h3 className="mt-3 text-2xl font-bold">{m.tagline}</h3>

            <p className="mt-5 text-xs font-bold uppercase tracking-wider text-zinc-400">Qué rellenas</p>
            <ul className="mt-2 flex flex-col gap-1.5">
              {m.fill.map((f) => (
                <li key={f} className="flex items-start gap-2 text-sm text-zinc-600 dark:text-zinc-300">
                  <Check size={15} className="mt-0.5 shrink-0 text-brand-500" /> {f}
                </li>
              ))}
            </ul>

            <div className="mt-5 rounded-xl bg-zinc-50 p-3 text-sm dark:bg-zinc-800/60">
              <span className="font-semibold">Haces match: </span>
              <span className="text-zinc-600 dark:text-zinc-400">{m.match}</span>
            </div>

            <div className="mt-5 flex flex-wrap gap-2">
              {m.perks.map((p) => (
                <span key={p} className="rounded-full bg-brand-50 px-3 py-1 text-xs font-medium text-brand-600 dark:bg-brand-500/10 dark:text-brand-400">
                  {p}
                </span>
              ))}
            </div>

            <Link to="/auth/register" className="mt-6 inline-block">
              <Button className="gap-2">
                Empezar con esta modalidad <ArrowRight size={16} />
              </Button>
            </Link>
          </div>

          {/* Tarjeta de ejemplo */}
          <div className="flex justify-center">
            <motion.div
              initial={{ scale: 0.9, rotate: -3 }}
              animate={{ scale: 1, rotate: 0 }}
              transition={{ type: "spring", damping: 16 }}
              className="w-60 overflow-hidden rounded-3xl border border-zinc-200 bg-white shadow-xl dark:border-zinc-700 dark:bg-zinc-800"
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
                <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">{m.example.line2}</p>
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
