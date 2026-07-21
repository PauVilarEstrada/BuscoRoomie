import { computeBadges, badgeCatalog } from "../../lib/badges";
import type { Profile } from "../../types/db";

/** "Mis insignias": muestra las ganadas destacadas y el resto en gris con cómo conseguirlas. */
export default function BadgeShowcase({ profile }: { profile: Profile | null }) {
  if (!profile) return null;
  const earned = computeBadges(profile);
  const earnedIds = new Set(earned.map((b) => b.id));
  const catalog = badgeCatalog();

  return (
    <section className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
      <h2 className="mb-1 text-sm font-semibold text-zinc-500 dark:text-zinc-400">Mis insignias</h2>
      <p className="mb-3 text-xs text-zinc-400">
        {earned.length} de {catalog.length} conseguidas. Aparecen en tu perfil para el resto de usuarios.
      </p>

      {/* Ganadas */}
      {earned.length > 0 && (
        <div className="mb-4 flex flex-wrap gap-2">
          {earned.map((b) => (
            <span key={b.id} title={b.label}
              className={`inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-bold ${b.color}`}>
              {b.emoji} {b.short ?? b.label}
            </span>
          ))}
        </div>
      )}

      {/* Por conseguir */}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {catalog.filter((c) => !earnedIds.has(c.id)).map((c) => (
          <div key={c.id} className="flex items-start gap-2 rounded-xl bg-zinc-50 p-3 opacity-70 dark:bg-zinc-800/50">
            <span className="text-lg grayscale">{c.emoji}</span>
            <div>
              <p className="text-xs font-semibold">{c.label}</p>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400">{c.how}</p>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
