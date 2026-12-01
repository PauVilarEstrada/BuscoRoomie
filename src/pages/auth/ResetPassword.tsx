import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import AuthShell, { FormError } from "../../components/auth/AuthShell";
import PasswordField from "../../components/auth/PasswordField";
import Button from "../../components/ui/Button";
import { api, ApiError } from "../../lib/api";

export default function ResetPassword() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const token = params.get("token") ?? "";
  const [password, setPassword] = useState("");
  const [repeat, setRepeat] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (password !== repeat) {
      setError(t("auth.err_password_match", "Las contraseñas no coinciden."));
      return;
    }
    setLoading(true);
    try {
      await api.post("/auth/reset", { token, password });
      navigate("/auth/login", { replace: true, state: { reset: true } });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t("common.error", "Algo ha fallado. Inténtalo de nuevo."));
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell
      title={t("auth.new_password_title", "Elige una contraseña nueva")}
      subtitle={t("auth.new_password_subtitle", "Por seguridad, cerraremos la sesión en el resto de dispositivos.")}
      footer={<Link to="/auth/login" className="font-semibold text-brand-600 hover:underline dark:text-brand-300">{t("auth.back_to_login", "Volver a iniciar sesión")}</Link>}
    >
      {!token ? (
        <FormError message={t("auth.invalid_link", "El enlace no es válido. Pide uno nuevo desde «¿Has olvidado tu contraseña?».")} />
      ) : (
        <form onSubmit={onSubmit} className="space-y-4">
          <PasswordField label={t("auth.new_password", "Contraseña nueva")} value={password} onChange={setPassword} autoComplete="new-password" showStrength />
          <PasswordField label={t("auth.repeat_password", "Repite la contraseña")} value={repeat} onChange={setRepeat} autoComplete="new-password" />
          <FormError message={error} />
          <Button type="submit" size="lg" className="w-full" loading={loading}>
            {t("auth.save_password", "Guardar contraseña")}
          </Button>
        </form>
      )}
    </AuthShell>
  );
}
