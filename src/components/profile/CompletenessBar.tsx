import { tx } from "../../lib/tx";
import { motion } from "framer-motion";
import { profileCompleteness } from "../../lib/completeness";
import type { Profile } from "../../types/db";

/** Barra "perfil completo %" para gamificar y animar a completar. */
export default function CompletenessBar({ profile }: { profile: Profile | null }) {
  const { percent, missing } = profileCompleteness(profile);
  if (percent >= 100) {
    return (
      <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-medium text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-400">
        {tx("🎉 ¡Perfil completo! Apareces mejor posicionado.")}
      </div>
    );
  }
  return (
    <div className="rounded-2xl border border-line bg-surface p-4">
      <div className="mb-2 flex items-center justify-between text-sm">
        <span className="font-semibold">{tx("Perfil completo")}</span>
        <span className="font-bold text-brand-500 dark:text-brand-300">{percent}%</span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-surface-2">
        <motion.div className="h-full rounded-full bg-gradient-to-r from-brand-400 to-brand-600"
          initial={{ width: 0 }} animate={{ width: `${percent}%` }} transition={{ duration: 0.8 }} />
      </div>
      {missing.length > 0 && (
        <p className="mt-2 text-xs text-muted">
          {tx("Te falta:")}{" "}{missing.slice(0, 3).join(", ")}.
        </p>
      )}
    </div>
  );
}
