import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { Check, Crown, ArrowLeft, Sparkles, Wand2 } from "lucide-react";
import Logo from "../components/ui/Logo";
import Button from "../components/ui/Button";
import { PLANS, annualDiscount, type PlanTier } from "../lib/plans";
import { startCheckout } from "../services/billingService";
import { isSupabaseConfigured } from "../lib/supabase";
import { useProfileStore } from "../stores/profileStore";
import SupportChat from "../components/support/SupportChat";

export default function Pricing() {
  const navigate = useNavigate();
  const profile = useProfileStore((s) => s.profile);
  const [annual, setAnnual] = useState(true);
  const [loading, setLoading] = useState<PlanTier | null>(null);
  const [error, setError] = useState<string | null>(null);
  const current = profile?.plan ?? "free";

  const order: PlanTier[] = ["free", "lite", "plus", "pro"];

  async function choose(id: PlanTier) {
    if (id === "free" || id === current) return;
    if (!profile) { navigate("/auth/register"); return; }
    setError(null);
    setLoading(id);
    try {
      await startCheckout(id, annual ? "annual" : "monthly");
      // startCheckout redirige a Stripe; si vuelve, es que falló la config
    } catch {
      setError(
        isSupabaseConfigured
          ? "El pago aún no está activo. Despliega las funciones de Stripe (ver STRIPE_SETUP.md)."
          : "Configura Supabase y Stripe para cobrar (ver STRIPE_SETUP.md)."
      );
    } finally {
      setLoading(null);
    }
  }

  return (
    <div className="mx-auto min-h-dvh max-w-4xl px-4 py-6">
      <SupportChat />
      <div className="mb-6 flex items-center justify-between">
        <Logo to={profile ? "/app" : "/"} />
        <Link to={profile ? "/app/settings" : "/"}
          className="inline-flex items-center gap-1.5 text-sm text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100">
          <ArrowLeft size={16} /> Volver
        </Link>
      </div>

      <div className="text-center">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-600 dark:bg-amber-500/10 dark:text-amber-400">
          <Crown size={13} /> Planes BuscoRoomie
        </span>
        <h1 className="mt-3 text-3xl font-extrabold tracking-tight sm:text-4xl">
          Encuentra roomie antes, sin límites
        </h1>
        <p className="mx-auto mt-2 max-w-lg text-zinc-500 dark:text-zinc-400">
          Lo esencial es gratis para siempre. Sube de plan para más likes, más chats,
          más Super Likes y adiós a los anuncios.
        </p>
      </div>

      {/* Toggle mensual/anual */}
      <div className="mt-6 flex items-center justify-center gap-3">
        <span className={`text-sm font-medium ${!annual ? "text-zinc-900 dark:text-zinc-100" : "text-zinc-400"}`}>Mensual</span>
        <button onClick={() => setAnnual((v) => !v)}
          className="relative h-7 w-12 rounded-full bg-brand-500 transition">
          <span className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-all ${annual ? "left-[22px]" : "left-0.5"}`} />
        </button>
        <span className={`text-sm font-medium ${annual ? "text-zinc-900 dark:text-zinc-100" : "text-zinc-400"}`}>
          Anual <span className="text-emerald-500">· ahorra ~2 meses</span>
        </span>
      </div>

      {/* Planes */}
      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {order.map((id, i) => {
          const plan = PLANS[id];
          const price = annual ? plan.annual : plan.monthly;
          const isCurrent = current === id;
          return (
            <motion.div
              key={id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.08 }}
              className={`relative flex flex-col rounded-3xl border p-6 ${
                plan.highlight
                  ? "border-brand-500 bg-white shadow-xl dark:bg-zinc-900"
                  : "border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900"
              }`}
            >
              {plan.highlight && (
                <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-brand-500 px-3 py-0.5 text-[11px] font-bold text-white">
                  MÁS POPULAR
                </span>
              )}
              <div className="flex items-center gap-2">
                {id !== "free" && <Sparkles size={18} className="text-brand-500" />}
                <h2 className="text-lg font-bold">{plan.name}</h2>
              </div>
              <div className="mt-2">
                {price === 0 ? (
                  <p className="text-3xl font-extrabold">Gratis</p>
                ) : (
                  <>
                    <p className="text-3xl font-extrabold">
                      {price.toFixed(2).replace(".", ",")} €
                      <span className="text-sm font-medium text-zinc-400"> /{annual ? "año" : "mes"}</span>
                    </p>
                    {annual && (
                      <p className="text-xs font-semibold text-emerald-500">
                        −{annualDiscount(plan)}% vs pagar mes a mes
                      </p>
                    )}
                  </>
                )}
              </div>

              <ul className="mt-5 flex flex-1 flex-col gap-2">
                {/* Ventaja estrella: el asistente de IA, resaltado */}
                {plan.highlightPerks?.map((p) => (
                  <li key={p} className="flex items-start gap-2 rounded-xl bg-brand-50 p-2.5 text-sm dark:bg-brand-500/10">
                    <Wand2 size={15} className="mt-0.5 shrink-0 text-brand-500" />
                    <span className="font-semibold text-brand-700 dark:text-brand-300">{p}</span>
                  </li>
                ))}
                {plan.perks.map((p) => (
                  <li key={p} className="flex items-start gap-2 text-sm">
                    <Check size={15} className="mt-0.5 shrink-0 text-brand-500" />
                    <span className="text-zinc-600 dark:text-zinc-300">{p}</span>
                  </li>
                ))}
              </ul>

              <div className="mt-6">
                {isCurrent ? (
                  <Button variant="secondary" className="w-full" disabled>Tu plan actual</Button>
                ) : id === "free" ? (
                  <Button variant="secondary" className="w-full" onClick={() => navigate(profile ? "/app" : "/auth/register")}>
                    Empezar gratis
                  </Button>
                ) : (
                  <Button
                    className={`w-full ${id === "pro" ? "!bg-zinc-900 hover:!bg-zinc-800 dark:!bg-white dark:!text-zinc-900" : ""}`}
                    disabled={loading !== null}
                    onClick={() => choose(id)}
                  >
                    {loading === id ? "Abriendo pago…" : `Elegir ${plan.name}`}
                  </Button>
                )}
              </div>
            </motion.div>
          );
        })}
      </div>

      {error && <p className="mt-4 text-center text-sm text-red-500">{error}</p>}
      {/* Bloque explicativo de la IA */}
      <div className="mx-auto mt-10 max-w-2xl rounded-3xl border border-brand-200 bg-brand-50 p-6 dark:border-brand-500/30 dark:bg-brand-500/10">
        <p className="inline-flex items-center gap-2 font-bold text-brand-700 dark:text-brand-300">
          <Wand2 size={18} /> Qué es el asistente de perfil con IA
        </p>
        <p className="mt-2 text-sm text-brand-900/80 dark:text-brand-200/80">
          Le sueltas cuatro ideas sobre ti («enfermera, turnos de noche, ordenada, tengo un gato»)
          y te devuelve tres biografías en tu idioma, una nota de perfil de 0 a 100 y consejos
          concretos para recibir más respuestas. Tú editas el texto y decides qué se guarda.
          Está incluido en Plus y Pro, sin coste adicional.
        </p>
      </div>

      <p className="mt-6 text-center text-xs text-zinc-400">
        Cancela cuando quieras. Los precios incluyen impuestos. El pago se procesa de forma segura con Stripe.
      </p>
    </div>
  );
}
