import { tx } from "../../lib/tx";
import { Briefcase, Cake, Cigarette, Clock, Home, MapPin, PartyPopper, PawPrint, Sparkles, Wallet, type LucideIcon } from "lucide-react";
import { matchReasons, type MatchReason } from "../../services/matchService";
import type { Profile } from "../../types/db";

const ICONS: Record<MatchReason["key"], LucideIcon> = {
  budget: Wallet, zone: MapPin, tidiness: Home, schedule: Clock, social: PartyPopper,
  smoke: Cigarette, pets: PawPrint, age: Cake, occupation: Briefcase,
};

/** «Por qué encajáis»: tres motivos concretos bajo el porcentaje de compatibilidad. */
export default function WhyMatch({ me, profile }: { me: Profile; profile: Profile }) {
  const reasons = matchReasons(me, profile);
  if (reasons.length === 0) return null;
  return (
    <section aria-label={tx("Por qué encajáis")} className="rounded-2xl bg-emerald-50/70 p-3 dark:bg-emerald-500/10">
      <p className="mb-1.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-emerald-700 dark:text-emerald-300">
        <Sparkles size={13} /> {tx("Por qué encajáis")}
      </p>
      <ul className="space-y-1">
        {reasons.map((r) => {
          const Icon = ICONS[r.key];
          return (
            <li key={r.key} className="flex items-start gap-2 text-sm text-fg">
              <Icon size={15} className="mt-0.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
              <span>{r.text}</span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
