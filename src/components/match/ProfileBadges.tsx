import type { Profile } from "../../types/db";
import { computeBadges } from "../../lib/badges";

/** Insignias compactas para las tarjetas (muestra las N más importantes). */
export default function ProfileBadges({ profile, max = 3, onDark = false }: {
  profile: Profile;
  max?: number;
  onDark?: boolean;
}) {
  const badges = computeBadges(profile).slice(0, max);
  if (badges.length === 0) return null;
  return (
    <span className="inline-flex flex-wrap items-center gap-1">
      {badges.map((b) => (
        <span
          key={b.id}
          title={b.label}
          className={`inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
            onDark ? "bg-white/20 text-white backdrop-blur" : b.color
          }`}
        >
          <span>{b.emoji}</span>
          {b.short && <span>{b.short}</span>}
        </span>
      ))}
    </span>
  );
}
