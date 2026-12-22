import { tx } from "../../lib/tx";
import { useSeo } from "../../lib/useSeo";
import { useState, type FormEvent } from "react";
import { Trans, useTranslation } from "react-i18next";
import { Link, useNavigate } from "react-router";
import { ShieldCheck } from "lucide-react";
import AuthShell, { FormError } from "../../components/auth/AuthShell";
import PasswordField, { PASSWORD_MIN } from "../../components/auth/PasswordField";
import Button from "../../components/ui/Button";
import { Field, TextInput } from "../../components/ui/forms";
import { api, ApiError } from "../../lib/api";
import { proofOfWork } from "../../lib/pow";
import { useAuthStore } from "../../stores/authStore";
import { useProfileStore } from "../../stores/profileStore";

export default function Register() {
  const { t, i18n } = useTranslation();
  useSeo({ title: tx("Crear cuenta"), description: tx("Crea tu cuenta gratis en Convivo y encuentra habitación y compañeros de piso compatibles."), path: "/auth/register" });
  const navigate = useNavigate();
  const refresh = useAuthStore((s) => s.refresh);
  const clearProfile = useProfileStore((s) => s.clear);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [accept, setAccept] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [step, setStep] = useState<"idle" | "checking" | "creating">("idle");

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (password.length < PASSWORD_MIN) {
      setError(t("auth.min_length", { defaultValue: "Mínimo {{n}} caracteres", n: PASSWORD_MIN }));
      return;
    }
    try {
      setStep("checking");
      const pow = await proofOfWork();
      setStep("creating");
      await api.post("/auth/register", { email, password, acceptTerms: true, pow, lang: i18n.resolvedLanguage?.split("-")[0] });
      clearProfile();
      await refresh();
      navigate("/onboarding", { replace: true });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t("common.error", "Algo ha fallado. Inténtalo de nuevo."));
    } finally {
      setStep("idle");
    }
  }

  return (
    <AuthShell
      title={t("auth.register_title", "Crea tu cuenta")}
      subtitle={t("auth.register_subtitle", "Gratis. En dos minutos tendrás tu perfil listo.")}
      footer={
        <>
          {t("auth.have_account", "¿Ya tienes cuenta?")}{" "}
          <Link to="/auth/login" className="font-semibold text-brand-600 hover:underline dark:text-brand-300">
            {t("auth.login", "Iniciar sesión")}
          </Link>
        </>
      }
    >
      <form onSubmit={onSubmit} className="space-y-4">
        <Field label={t("auth.email", "Email")}>
          <TextInput type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required autoFocus />
        </Field>
        <PasswordField label={t("auth.password", "Contraseña")} value={password} onChange={setPassword} autoComplete="new-password" showStrength />
        <label className="flex items-start gap-3 text-sm text-muted">
          <input type="checkbox" checked={accept} onChange={(e) => setAccept(e.target.checked)} required className="mt-0.5 h-4 w-4 rounded accent-brand-600" />
          <span>
            <Trans
              i18nKey="auth.accept_terms"
              defaults={tx("Acepto las <0>condiciones de uso</0> y la <1>política de privacidad</1>, y confirmo que tengo 16 años o más.")}
              components={[
                <Link key="t" to="/legal/terms" className="font-medium text-fg underline underline-offset-2" />,
                <Link key="p" to="/legal/privacy" className="font-medium text-fg underline underline-offset-2" />,
              ]}
            />
          </span>
        </label>
        <FormError message={error} />
        <Button type="submit" size="lg" className="w-full" loading={step !== "idle"} disabled={!accept}>
          {step === "checking" ? t("auth.checking", "Comprobando que eres humano…") : t("auth.create", "Crear cuenta")}
        </Button>
        <p className="flex items-center justify-center gap-1.5 text-xs text-subtle">
          <ShieldCheck size={13} /> {t("auth.no_captcha", "Protección anti-bots sin captchas ni rastreadores.")}
        </p>
      </form>
    </AuthShell>
  );
}
