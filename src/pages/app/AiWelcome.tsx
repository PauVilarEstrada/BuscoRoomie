import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { motion } from "framer-motion";
import {
  Sparkles, Wand2, PenLine, Gauge, Lightbulb, Check, ArrowRight, MessageCircleQuestion, Crown,
} from "lucide-react";
import Button from "../../components/ui/Button";
import { useProfileStore } from "../../stores/profileStore";
import { hasAiAssistant } from "../../lib/badges";

/**
 * Pantalla de bienvenida al asistente de IA.
 *
 * Es a donde lleva la notificación que recibe el usuario justo después de
 * contratar un plan: explica qué acaba de desbloquear y cómo usarlo, paso a paso.
 */
export default function AiWelcome() {
  const { t } = useTranslation();
  const profile = useProfileStore((s) => s.profile);
  const paid = profile ? hasAiAssistant(profile) : false;

  const steps = [
    {
      icon: PenLine,
      title: "1. Suelta cuatro ideas",
      desc: "No hace falta que escribas frases bonitas ni completas. Con algo como «enfermera, turnos de noche, ordenada, tengo un gato, me gusta cocinar» ya tiene de sobra.",
    },
    {
      icon: Wand2,
      title: "2. Pulsa en generar",
      desc: "En unos segundos te propone tres biografías con tonos distintos: una cercana, una directa y práctica, y otra con más personalidad. Eliges la que más se parezca a ti.",
    },
    {
      icon: Gauge,
      title: "3. Mira tu nota",
      desc: "Puntúa tu perfil de 0 a 100 teniendo en cuenta lo que has contado, tus fotos y lo completa que está tu ficha.",
    },
    {
      icon: Lightbulb,
      title: "4. Aplica los consejos",
      desc: "Te dice exactamente qué te falta: más fotos, mencionar tus horarios, verificar el teléfono… Son los cambios que más matches generan.",
    },
    {
      icon: Check,
      title: "5. Edita y guarda",
      desc: "El texto es tuyo: retócalo todo lo que quieras antes de guardarlo. La IA propone, tú decides.",
    },
  ];

  return (
    <div className="mx-auto max-w-2xl">
      {/* Cabecera */}
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-brand-500 to-brand-700 p-8 text-white"
      >
        <span className="pointer-events-none absolute -top-8 -right-8 h-40 w-40 rounded-full bg-white/10" />
        <span className="grid h-14 w-14 place-items-center rounded-2xl bg-white/20 backdrop-blur">
          <Sparkles size={28} />
        </span>
        <h1 className="mt-5 text-2xl font-extrabold tracking-tight sm:text-3xl">
          {paid ? "Ya tienes el asistente de perfil" : "El asistente de perfil con IA"}
        </h1>
        <p className="mt-3 max-w-lg text-white/90">
          {paid
            ? "Gracias por confiar en nosotros. Tu plan incluye el asistente con inteligencia artificial: escribe tu biografía por ti, puntúa tu perfil y te dice exactamente qué mejorar para recibir más respuestas."
            : "Está incluido en los planes Plus y Pro. Convierte cuatro ideas sueltas en una biografía en condiciones, puntúa tu perfil y te dice qué mejorar."}
        </p>
        {paid && (
          <span className="mt-5 inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1.5 text-xs font-bold backdrop-blur">
            <Crown size={13} /> Plan {profile?.plan === "pro" ? "Pro" : "Plus"} activo
          </span>
        )}
      </motion.div>

      {/* Pasos */}
      <h2 className="mt-8 mb-4 text-lg font-extrabold">Cómo se usa</h2>
      <div className="flex flex-col gap-3">
        {steps.map(({ icon: Icon, title, desc }, i) => (
          <motion.div
            key={title}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.06 }}
            className="flex gap-4 rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900"
          >
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-500 dark:bg-brand-500/10 dark:text-brand-400">
              <Icon size={20} />
            </span>
            <div className="min-w-0">
              <h3 className="font-bold">{title}</h3>
              <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">{desc}</p>
            </div>
          </motion.div>
        ))}
      </div>

      {/* Dónde está */}
      <div className="mt-6 rounded-2xl border border-brand-200 bg-brand-50 p-5 dark:border-brand-500/30 dark:bg-brand-500/10">
        <p className="text-sm font-bold text-brand-700 dark:text-brand-300">¿Dónde lo encuentro?</p>
        <p className="mt-1 text-sm text-brand-900/80 dark:text-brand-200/80">
          En <strong>Perfil → Bio</strong>, justo debajo del cuadro de texto, tienes el botón
          «Escribir mi bio con IA». Puedes usarlo tantas veces como quieras hasta dar con la
          biografía que te convenza.
        </p>
        <Link to="/app/settings" className="mt-4 inline-block">
          <Button>
            <span className="inline-flex items-center gap-2">
              {paid ? "Ir a mi perfil y probarlo" : "Ir a mi perfil"} <ArrowRight size={15} />
            </span>
          </Button>
        </Link>
      </div>

      {/* Si aún no paga */}
      {!paid && (
        <div className="mt-4 rounded-2xl border border-zinc-200 bg-white p-5 text-center dark:border-zinc-800 dark:bg-zinc-900">
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            El asistente está incluido en Plus (2,99 €/mes) y Pro (4,99 €/mes), junto con más
            likes, más chats y navegación sin anuncios.
          </p>
          <Link to="/pricing" className="mt-4 inline-block">
            <Button variant="secondary">{t("assistant.locked_cta")}</Button>
          </Link>
        </div>
      )}

      {/* Otra IA de la casa */}
      <div className="mt-8 rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
        <p className="inline-flex items-center gap-2 font-bold">
          <MessageCircleQuestion size={18} className="text-brand-500" />
          Y además, el asistente de ayuda
        </p>
        <p className="mt-1.5 text-sm text-zinc-500 dark:text-zinc-400">
          En la burbuja de abajo a la derecha tienes un asistente que responde al instante a
          cualquier duda sobre la app, en tu idioma y a cualquier hora. Ese lo tiene todo el
          mundo, gratis. Si no sabe algo, te pone en contacto con el equipo.
        </p>
      </div>

      <p className="mt-8 mb-4 text-center text-xs text-zinc-400">
        La IA propone, tú decides. Nunca publicamos nada en tu perfil sin que lo guardes tú.
      </p>
    </div>
  );
}
