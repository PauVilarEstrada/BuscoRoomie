import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import Logo from "../../components/ui/Logo";
import Button from "../../components/ui/Button";
import { supabase, isSupabaseConfigured } from "../../lib/supabase";
import SupportChat from "../../components/support/SupportChat";

/**
 * Formulario compartido de Login/Registro (Fase 3 lo ampliará con el onboarding).
 * Ya es funcional si Supabase está configurado en el .env.
 */
export default function AuthForm({ mode }: { mode: "login" | "register" }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const isLogin = mode === "login";

  // Captura el código de referido del enlace (?ref=CODE) para aplicarlo tras registrarse
  const ref = new URLSearchParams(window.location.search).get("ref");
  if (ref) sessionStorage.setItem("br-ref", ref);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (!isSupabaseConfigured) {
      setError("Configura primero Supabase en el archivo .env (ver README).");
      return;
    }
    setLoading(true);
    const { error } = isLogin
      ? await supabase.auth.signInWithPassword({ email, password })
      : await supabase.auth.signUp({ email, password });
    setLoading(false);
    if (error) setError(error.message);
    else navigate("/app");
  }

  async function handleGoogle() {
    if (!isSupabaseConfigured) {
      setError("Configura primero Supabase en el archivo .env (ver README).");
      return;
    }
    await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${window.location.origin}/app` },
    });
  }

  const inputClass =
    "w-full rounded-xl border border-zinc-300 bg-white px-4 py-2.5 text-sm outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20 dark:border-zinc-700 dark:bg-zinc-900";

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center px-4">
      <SupportChat />
      <div className="w-full max-w-sm">
        <div className="mb-8 flex justify-center">
          <Logo />
        </div>
        <h1 className="mb-6 text-center text-2xl font-bold">
          {t(isLogin ? "auth.login_title" : "auth.register_title")}
        </h1>

        <Button variant="secondary" className="w-full" onClick={handleGoogle}>
          <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden>
            <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.27-4.74 3.27-8.1Z" />
            <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23Z" />
            <path fill="#FBBC05" d="M5.84 14.1a6.6 6.6 0 0 1 0-4.2V7.06H2.18a11 11 0 0 0 0 9.88l3.66-2.84Z" />
            <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15A11 11 0 0 0 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52Z" />
          </svg>
          {t("auth.google")}
        </Button>

        <div className="my-5 flex items-center gap-3 text-xs text-zinc-400">
          <div className="h-px flex-1 bg-zinc-200 dark:bg-zinc-800" />
          {t("auth.or")}
          <div className="h-px flex-1 bg-zinc-200 dark:bg-zinc-800" />
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-3">
          <input
            type="email"
            required
            placeholder={t("auth.email")}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={inputClass}
          />
          <input
            type="password"
            required
            minLength={6}
            placeholder={t("auth.password")}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={inputClass}
          />
          {isLogin && (
            <Link to="/auth/forgot" className="self-end text-xs font-medium text-brand-500 hover:underline">
              ¿Olvidaste tu contraseña?
            </Link>
          )}
          {error && <p className="text-sm text-red-500">{error}</p>}
          <Button type="submit" disabled={loading} className="mt-1 w-full">
            {t(isLogin ? "landing.cta_login" : "landing.cta_register")}
          </Button>
        </form>

        {!isLogin && (
          <p className="mt-4 text-center text-xs text-zinc-400">
            {t("auth.legal_pre")}{" "}
            <Link to="/legal/terms" className="text-brand-500 hover:underline">{t("legal.terms")}</Link>
            {" "}{t("auth.legal_and")}{" "}
            <Link to="/legal/privacy" className="text-brand-500 hover:underline">{t("legal.privacy")}</Link>.
          </p>
        )}

        <p className="mt-6 text-center text-sm text-zinc-500 dark:text-zinc-400">
          {t(isLogin ? "auth.no_account" : "auth.has_account")}{" "}
          <Link
            to={isLogin ? "/auth/register" : "/auth/login"}
            className="font-semibold text-brand-500 hover:underline"
          >
            {t(isLogin ? "auth.signup_link" : "auth.login_link")}
          </Link>
        </p>
      </div>
    </div>
  );
}
