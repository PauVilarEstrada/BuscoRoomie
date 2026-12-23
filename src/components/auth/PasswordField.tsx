import { tx } from "../../lib/tx";
import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { Eye, EyeOff } from "lucide-react";
import { inputClass } from "../ui/forms";

export const PASSWORD_MIN = 10;

const LEVELS = [
  { label: tx("Muy débil"), color: "bg-red-500" },
  { label: tx("Débil"), color: "bg-orange-500" },
  { label: tx("Aceptable"), color: "bg-amber-500" },
  { label: tx("Buena"), color: "bg-emerald-500" },
  { label: tx("Excelente"), color: "bg-emerald-600" },
];
const LONG = 14;
const VERY_LONG = 18;

// Clases de caracteres: minúscula "a", mayúscula "A", dígito "7", símbolo "!" (no casa con "a").
// https://regex101.com/?flavor=javascript&regex=%5B%5Ea-zA-Z0-9%5D&testString=!%0Aa
const CLASSES = [/[a-z]/, /[A-Z]/, /\d/, /[^a-zA-Z0-9]/];

/** Estimación sencilla de robustez (0-4): longitud y variedad. La política real la aplica el servidor. */
export function passwordScore(pw: string): number {
  if (pw.length < PASSWORD_MIN) return 0;
  const variety = CLASSES.filter((re) => re.test(pw)).length;
  const lengthBonus = (pw.length >= LONG ? 1 : 0) + (pw.length >= VERY_LONG ? 1 : 0);
  return Math.min(LEVELS.length - 1, Math.max(1, variety - 1 + lengthBonus));
}

export default function PasswordField({ label, value, onChange, autoComplete, showStrength = false }: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  autoComplete: "current-password" | "new-password";
  showStrength?: boolean;
}) {
  const { t } = useTranslation();
  const id = useId();
  const [visible, setVisible] = useState(false);
  const score = passwordScore(value);
  const level = LEVELS[score] ?? LEVELS[0];

  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium">{label}</label>
      <div className="relative">
        <input
          id={id}
          type={visible ? "text" : "password"}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          autoComplete={autoComplete}
          required
          minLength={autoComplete === "new-password" ? PASSWORD_MIN : undefined}
          className={`${inputClass} pr-12`}
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? t("auth.hide_password", "Ocultar contraseña") : t("auth.show_password", "Mostrar contraseña")}
          className="absolute inset-y-0 right-1 my-auto grid h-9 w-9 place-items-center rounded-lg text-subtle hover:text-fg"
        >
          {visible ? <EyeOff size={18} /> : <Eye size={18} />}
        </button>
      </div>
      {showStrength && value.length > 0 && (
        <div className="mt-2" aria-live="polite">
          <div className="flex gap-1">
            {LEVELS.slice(1).map((l, i) => (
              <span key={l.label} className={`h-1 flex-1 rounded-full ${i < score ? level.color : "bg-line"}`} />
            ))}
          </div>
          <p className="mt-1.5 text-xs text-subtle">
            {value.length < PASSWORD_MIN
              ? t("auth.min_length", { defaultValue: "Mínimo {{n}} caracteres", n: PASSWORD_MIN })
              : t(`auth.strength.${score}`, level.label)}
          </p>
        </div>
      )}
    </div>
  );
}
