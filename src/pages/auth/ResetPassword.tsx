import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Eye, EyeOff, Check, X } from "lucide-react";
import Logo from "../../components/ui/Logo";
import Button from "../../components/ui/Button";
import { supabase } from "../../lib/supabase";

const PASSWORD_RULES = {
  length: (p: string) => p.length >= 6,
  upper: (p: string) => /[A-Z]/.test(p),
  lower: (p: string) => /[a-z]/.test(p),
  digit: (p: string) => /[0-9]/.test(p),
};

function passwordIsValid(p: string) {
  return Object.values(PASSWORD_RULES).every((rule) => rule(p));
}

/** Página a la que llega el enlace del email (Supabase abre sesión de recuperación). */
export default function ResetPassword() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (!passwordIsValid(password)) { setError(t("auth.err_password_rules")); return; }
    if (password !== confirm) { setError(t("auth.err_password_match")); return; }
    setLoading(true);
    const { error } = await supabase.auth.updateUser({ password });
    setLoading(false);
    if (error) setError(error.message);
    else navigate("/app");
  }

  const inputClass =
    "w-full rounded-xl border border-zinc-300 bg-white px-4 py-2.5 text-sm outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20 dark:border-zinc-700 dark:bg-zinc-900";

  const rules = [
    { ok: PASSWORD_RULES.length(password), label: t("auth.rule_length") },
    { ok: PASSWORD_RULES.upper(password), label: t("auth.rule_upper") },
    { ok: PASSWORD_RULES.lower(password), label: t("auth.rule_lower") },
    { ok: PASSWORD_RULES.digit(password), label: t("auth.rule_digit") },
  ];

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center px-4">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex justify-center"><Logo /></div>
        <h1 className="mb-6 text-center text-2xl font-bold">{t("auth.new_password_title")}</h1>
        <form onSubmit={submit} className="flex flex-col gap-3">
          <div className="relative">
            <input type={showPassword ? "text" : "password"} required minLength={6}
              placeholder={t("auth.new_password")} value={password}
              onChange={(e) => setPassword(e.target.value)} className={inputClass + " pr-11"} />
            <button
              type="button"
              onClick={() => setShowPassword((s) => !s)}
              aria-label={t(showPassword ? "auth.hide_password" : "auth.show_password")}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 transition hover:text-zinc-700 dark:hover:text-zinc-200"
            >
              {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>
          <div className="relative">
            <input type={showPassword ? "text" : "password"} required minLength={6}
              placeholder={t("auth.repeat_password")} value={confirm}
              onChange={(e) => setConfirm(e.target.value)} className={inputClass + " pr-11"} />
            {confirm.length > 0 && (
              <span className="absolute right-3 top-1/2 -translate-y-1/2">
                {confirm === password ? (
                  <Check size={18} className="text-emerald-500" />
                ) : (
                  <X size={18} className="text-red-500" />
                )}
              </span>
            )}
          </div>
          <ul className="grid grid-cols-2 gap-1 text-xs">
            {rules.map((r) => (
              <li key={r.label} className={"flex items-center gap-1 " + (r.ok ? "text-emerald-600 dark:text-emerald-400" : "text-zinc-400")}>
                {r.ok ? <Check size={13} /> : <X size={13} />}
                {r.label}
              </li>
            ))}
          </ul>
          {error && <p className="text-sm text-red-500">{error}</p>}
          <Button type="submit" disabled={loading} className="w-full">
            {loading ? t("auth.saving") : t("auth.change_password")}
          </Button>
        </form>
      </div>
    </div>
  );
}
