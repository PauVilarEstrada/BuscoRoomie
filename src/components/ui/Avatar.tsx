import { tx } from "../../lib/tx";
import { avatarUrl } from "../../lib/avatar";
import { presenceOf } from "../../lib/presence";
import type { Photo } from "../../types/db";

const SIZES = {
  sm: "h-9 w-9 text-sm",
  md: "h-11 w-11 text-base",
  lg: "h-14 w-14 text-lg",
  xl: "h-24 w-24 text-3xl",
} as const;

const TONES = [
  "bg-brand-100 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300",
  "bg-accent-100 text-accent-700 dark:bg-accent-500/15 dark:text-accent-300",
  "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300",
  "bg-sky-100 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300",
  "bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300",
];

const toneFor = (name: string) => TONES[[...name].reduce((acc, ch) => acc + ch.charCodeAt(0), 0) % TONES.length];

/** Foto de perfil con inicial de respaldo y punto de "activo ahora". */
export default function Avatar({ name, photos, size = "md", lastActiveAt, className = "" }: {
  name: string;
  photos?: Pick<Photo, "storage_path" | "kind" | "is_avatar" | "position">[] | null;
  size?: keyof typeof SIZES;
  lastActiveAt?: string | null;
  className?: string;
}) {
  const url = avatarUrl(photos as Photo[] | undefined);
  const online = presenceOf(lastActiveAt) === "now";
  return (
    <span className={`relative inline-flex shrink-0 ${className}`}>
      {url ? (
        <img src={url} alt="" loading="lazy" className={`${SIZES[size]} rounded-full object-cover ring-1 ring-black/5`} />
      ) : (
        <span className={`${SIZES[size]} grid place-items-center rounded-full font-semibold ${toneFor(name || "?")}`}>
          {(name || "?").trim().charAt(0).toUpperCase()}
        </span>
      )}
      {online && <span className="absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-surface bg-emerald-500" aria-label={tx("Activo ahora")} />}
    </span>
  );
}
