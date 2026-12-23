import { tx } from "../../lib/tx";
import { useId, useMemo } from "react";
import { MapPin } from "lucide-react";
import { inputClass } from "./forms";
import { areaSuggestions, metroOf, METROS } from "../../lib/cities";

const MIN_TO_WARN = 3;

/**
 * Campo de ubicación con sugerencias de barrios y municipios de Barcelona,
 * Madrid y Valencia. Si la ciudad no es una de ellas, avisa de que estamos
 * en lista de espera (puede registrarse igualmente).
 */
export default function AreaInput({ value, onChange, placeholder = tx("Ej. Gràcia, Barcelona"), required, showWaitlist = true }: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  required?: boolean;
  showWaitlist?: boolean;
}) {
  const listId = useId();
  const options = useMemo(() => areaSuggestions(value), [value]);
  const outside = showWaitlist && value.trim().length >= MIN_TO_WARN && !metroOf(value);

  return (
    <div>
      <div className="relative">
        <MapPin size={17} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-subtle" />
        <input
          value={value}
          onChange={(e) => onChange(e.target.value)}
          list={listId}
          required={required}
          placeholder={placeholder}
          autoComplete="off"
          className={`${inputClass} pl-10`}
        />
        <datalist id={listId}>
          {options.map((o) => <option key={o} value={o} />)}
        </datalist>
      </div>
      {outside && (
        <p className="mt-2 rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:bg-amber-500/10 dark:text-amber-200">
          {tx("De momento estamos en")}{" "}{METROS.map((m) => m.name).join(", ")} {tx("y sus áreas metropolitanas. Puedes registrarte igualmente: te avisaremos en cuanto lleguemos a tu ciudad.")}
        </p>
      )}
    </div>
  );
}
