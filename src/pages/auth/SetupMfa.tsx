import { useNavigate } from "react-router-dom";
import AuthShell from "../../components/auth/AuthShell";
import MfaSetup from "../../components/auth/MfaSetup";
import { pendingAuthStep, useAuthStore } from "../../stores/authStore";

/** Paso obligatorio para cuentas de administración: activar la verificación en dos pasos. */
export default function SetupMfa() {
  const navigate = useNavigate();
  const { refresh, signOut } = useAuthStore();

  async function done() {
    const user = await refresh();
    navigate(pendingAuthStep(user) ?? "/app", { replace: true });
  }

  async function logout() {
    await signOut();
    navigate("/");
  }

  return (
    <AuthShell
      title="Protege tu cuenta de administración"
      subtitle="Las cuentas con acceso al panel deben usar verificación en dos pasos. Solo te llevará un minuto."
      footer={<button onClick={() => void logout()} className="font-medium hover:text-fg">Cerrar sesión</button>}
    >
      <MfaSetup onDone={() => void done()} />
    </AuthShell>
  );
}
