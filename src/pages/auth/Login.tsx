import { useState, type FormEvent } from "react";
import { tx } from "../../lib/tx";
import { useSeo } from "../../lib/useSeo";
import { useTranslation } from "react-i18next";
import { Link, useLocation, useNavigate } from "react-router";
import { Fingerprint, KeyRound } from "lucide-react";
import AuthShell, { FormError } from "../../components/auth/AuthShell";
import PasswordField from "../../components/auth/PasswordField";
import Button from "../../components/ui/Button";
import { Field, TextInput } from "../../components/ui/forms";
import { api, ApiError } from "../../lib/api";
import { loginWithPasskey, passkeysSupported } from "../../lib/passkeys";
import { pendingAuthStep, useAuthStore } from "../../stores/authStore";
import { useProfileStore } from "../../stores/profileStore";

const TOTP_LENGTH = 6;

/** Inicio de sesión con email y contraseña, y segundo paso si la cuenta tiene verificación en dos pasos. */
export default function Login() {
  const { t } = useTranslation();
  useSeo({ title: tx("Entrar"), description: tx("Accede a tu cuenta de Convivo para ver tus matches, mensajes y visitas."), path: "/auth/login" });
  const navigate = useNavigate();
  const location = useLocation();
  const refresh = useAuthStore((s) => s.refresh);
  const clearProfile = useProfileStore((s) => s.clear);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [challenge, setChallenge] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const from = (location.state as { from?: string } | null)?.from ?? "/app";

  async function finish() {
    clearProfile();
    const user = await refresh();
    navigate(pendingAuthStep(user) ?? from, { replace: true });
  }

  async function run(action: () => Promise<void>) {
    setError(null);
    setLoading(true);
    try {
      await action();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t("common.error", "Algo ha fallado. Inténtalo de nuevo."));
    } finally {
      setLoading(false);
    }
  }

  const onLogin = (e: FormEvent) => {
    e.preventDefault();
    void run(async () => {
      const res = await api.post<{ ok?: boolean; mfaRequired?: boolean; challenge?: string }>("/auth/login", { email, password });
      if (res.mfaRequired && res.challenge) {
        setChallenge(res.challenge);
        return;
      }
      await finish();
    });
  };

  const onPasskey = () => {
    void run(async () => {
      try {
        await loginWithPasskey();
      } catch (err) {
        if (err instanceof Error && err.name === "NotAllowedError") return;
        throw err;
      }
      await finish();
    });
  };

  const onMfa = (e: FormEvent) => {
    e.preventDefault();
    void run(async () => {
      await api.post("/auth/login/mfa", { challenge, code });
      await finish();
    });
  };

  if (challenge) {
    return (
      <AuthShell
        title={t("auth.mfa_title", "Verificación en dos pasos")}
        subtitle={t("auth.mfa_subtitle", "Introduce el código de 6 dígitos de tu app de autenticación o uno de tus códigos de recuperación.")}
      >
        <form onSubmit={onMfa} className="space-y-4">
          <Field label={t("auth.mfa_code", "Código")}>
            <TextInput
              value={code}
              onChange={(e) => setCode(e.target.value)}
              inputMode="numeric"
              autoComplete="one-time-code"
              autoFocus
              required
              maxLength={16}
              placeholder={"0".repeat(TOTP_LENGTH)}
              className="text-center font-mono text-lg tracking-[0.4em]"
            />
          </Field>
          <FormError message={error} />
          <Button type="submit" size="lg" className="w-full" loading={loading}>
            <KeyRound size={18} /> {t("auth.verify", "Verificar")}
          </Button>
          <button type="button" onClick={() => setChallenge(null)} className="w-full text-sm text-muted hover:text-fg">
            {t("auth.back", "Volver")}
          </button>
        </form>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title={t("auth.login_title", "Bienvenido de nuevo")}
      subtitle={t("auth.login_subtitle", "Inicia sesión para seguir buscando a tu roomie.")}
      footer={
        <>
          {t("auth.no_account", "¿Aún no tienes cuenta?")}{" "}
          <Link to="/auth/register" className="font-semibold text-brand-600 hover:underline dark:text-brand-300">
            {t("auth.create_account", "Crea una gratis")}
          </Link>
        </>
      }
    >
      <form onSubmit={onLogin} className="space-y-4">
        <Field label={t("auth.email", "Email")}>
          <TextInput type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required autoFocus />
        </Field>
        <PasswordField label={t("auth.password", "Contraseña")} value={password} onChange={setPassword} autoComplete="current-password" />
        <div className="flex justify-end">
          <Link to="/auth/forgot" className="text-sm font-medium text-brand-600 hover:underline dark:text-brand-300">
            {t("auth.forgot", "¿Has olvidado tu contraseña?")}
          </Link>
        </div>
        <FormError message={error} />
        <Button type="submit" size="lg" className="w-full" loading={loading}>
          {t("auth.login", "Iniciar sesión")}
        </Button>
        {passkeysSupported() && (
          <>
            <div className="flex items-center gap-3 text-xs text-subtle"><span className="h-px flex-1 bg-line" />{t("auth.or", "o")}<span className="h-px flex-1 bg-line" /></div>
            <Button type="button" variant="outline" size="lg" className="w-full" onClick={onPasskey} disabled={loading}>
              <Fingerprint size={18} /> {t("auth.passkey_login", "Entrar con passkey")}
            </Button>
          </>
        )}
      </form>
    </AuthShell>
  );
}
