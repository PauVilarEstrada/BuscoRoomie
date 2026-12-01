import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import AuthShell, { FormError } from "../../components/auth/AuthShell";
import PasswordField from "../../components/auth/PasswordField";
import Button from "../../components/ui/Button";
import { api, ApiError } from "../../lib/api";
import { pendingAuthStep, useAuthStore } from "../../stores/authStore";

/** Cambio obligatorio de la contraseña temporal (p. ej. la cuenta de administración inicial). */
export default function ChangePassword() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { refresh, signOut } = useAuthStore();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [repeat, setRepeat] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function logout() {
    await signOut();
    navigate("/");
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (next !== repeat) {
      setError(t("auth.err_password_match", "Las contraseñas no coinciden."));
      return;
    }
    setLoading(true);
    try {
      await api.post("/auth/password", { current, next });
      const user = await refresh();
      navigate(pendingAuthStep(user) ?? "/app", { replace: true });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t("common.error", "Algo ha fallado. Inténtalo de nuevo."));
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell
      title={t("auth.change_title", "Cambia tu contraseña temporal")}
      subtitle={t("auth.change_subtitle", "Por seguridad, elige una contraseña propia antes de continuar.")}
      footer={<button onClick={() => void logout()} className="font-medium hover:text-fg">{t("auth.logout", "Cerrar sesión")}</button>}
    >
      <form onSubmit={onSubmit} className="space-y-4">
        <PasswordField label={t("auth.current_password", "Contraseña actual")} value={current} onChange={setCurrent} autoComplete="current-password" />
        <PasswordField label={t("auth.new_password", "Contraseña nueva")} value={next} onChange={setNext} autoComplete="new-password" showStrength />
        <PasswordField label={t("auth.repeat_password", "Repite la contraseña")} value={repeat} onChange={setRepeat} autoComplete="new-password" />
        <FormError message={error} />
        <Button type="submit" size="lg" className="w-full" loading={loading}>{t("auth.save_password", "Guardar contraseña")}</Button>
      </form>
    </AuthShell>
  );
}
