import { Star } from "lucide-react";

/** Estrellas de solo lectura o interactivas (1-5). */
export default function Stars({ value, size = 16, onChange }: {
  value: number;
  size?: number;
  onChange?: (v: number) => void;
}) {
  return (
    <span className="inline-flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          disabled={!onChange}
          onClick={() => onChange?.(n)}
          className={onChange ? "transition hover:scale-110" : "cursor-default"}
          aria-label={`${n} estrellas`}
        >
          <Star
            size={size}
            className={n <= Math.round(value) ? "text-amber-400" : "text-zinc-300 dark:text-zinc-600"}
            fill={n <= Math.round(value) ? "currentColor" : "none"}
          />
        </button>
      ))}
    </span>
  );
}
