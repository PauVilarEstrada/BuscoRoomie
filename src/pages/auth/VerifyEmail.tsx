import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useSearchParams } from "react-router-dom";
import { CheckCircle2, XCircle } from "lucide-react";
import AuthShell from "../../components/auth/AuthShell";
import Button from "../../components/ui/Button";
import { api } from "../../lib/api";
import { useAuthStore } from "../../stores/authStore";

/** Confirma el email con el token del enlace recibido por correo. */
export default function VerifyEmail() {
  const { t } = useTranslation();
  const [params] = useSearchParams();
  const refresh = useAuthStore((s) => s.refresh);
  const [state, setState] = useState<"loading" | "ok" | "error">("loading");

  useEffect(() => {
    const token = params.get("token");
    if (!token) {
      setState("error");
      return;
    }
    void (async () => {
      try {
        await api.post("/auth/verify-email", { token });
        await refresh();
        setState("ok");
      } catch {
        setState("error");
      }
    })();
  }, [params, refresh]);

  const ok = state === "ok";
  const titles: Record<typeof state, string> = {
    loading: t("auth.verifying", "Verificando…"),
    ok: t("auth.verified", "¡Email confirmado!"),
    error: t("auth.verify_failed", "Enlace no válido"),
  };
  return (
    <AuthShell title={titles[state]}>
      {state !== "loading" && (
        <div className="space-y-6">
          <div className="flex items-center gap-3 text-muted">
            {ok ? <CheckCircle2 className="text-emerald-500" /> : <XCircle className="text-red-500" />}
            <p className="text-sm">
              {ok
                ? t("auth.verified_body", "Tu cuenta está verificada. Ya puedes seguir.")
                : t("auth.verify_failed_body", "El enlace ha caducado o ya se usó. Puedes pedir otro desde Ajustes.")}
            </p>
          </div>
          <Link to="/app"><Button size="lg" className="w-full">{t("auth.continue", "Continuar")}</Button></Link>
        </div>
      )}
    </AuthShell>
  );
}
