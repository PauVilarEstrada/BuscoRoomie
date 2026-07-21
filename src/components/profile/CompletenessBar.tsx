import { motion } from "framer-motion";
import { profileCompleteness } from "../../lib/completeness";
import type { Profile } from "../../types/db";

/** Barra "perfil completo %" para gamificar y animar a completar. */
export default function CompletenessBar({ profile }: { profile: Profile | null }) {
  const { percent, missing } = profileCompleteness(profile);
  if (percent >= 100) {
    return (
      <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-medium text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-400">
        🎉 ¡Perfil completo! Apareces mejor posicionado.
      </div>
    );
  }
  return (
    <div className="rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
      <div className="mb-2 flex items-center justify-between text-sm">
        <span className="font-semibold">Perfil completo</span>
        <span className="font-bold text-brand-500">{percent}%</span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
        <motion.div className="h-full rounded-full bg-gradient-to-r from-brand-400 to-brand-600"
          initial={{ width: 0 }} animate={{ width: `${percent}%` }} transition={{ duration: 0.8 }} />
      </div>
      {missing.length > 0 && (
        <p className="mt-2 text-xs text-zinc-500 dark:text-zinc-400">
          Te falta: {missing.slice(0, 3).join(", ")}.
        </p>
      )}
    </div>
  );
}
