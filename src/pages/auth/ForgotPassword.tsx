import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { MailCheck } from "lucide-react";
import AuthShell, { FormError } from "../../components/auth/AuthShell";
import Button from "../../components/ui/Button";
import { Field, TextInput } from "../../components/ui/forms";
import { api, ApiError } from "../../lib/api";
import { proofOfWork } from "../../lib/pow";

export default function ForgotPassword() {
  const { t } = useTranslation();
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState<{ mailEnabled: boolean } | null>(null);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const pow = await proofOfWork();
      setSent(await api.post<{ mailEnabled: boolean }>("/auth/forgot", { email, pow }));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t("common.error", "Algo ha fallado. Inténtalo de nuevo."));
    } finally {
      setLoading(false);
    }
  }

  const back = (
    <Link to="/auth/login" className="font-semibold text-brand-600 hover:underline dark:text-brand-300">
      {t("auth.back_to_login", "Volver a iniciar sesión")}
    </Link>
  );

  if (sent) {
    return (
      <AuthShell title={t("auth.check_email_title", "Revisa tu correo")} footer={back}>
        <div className="card flex gap-4 p-5">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-500/10 dark:text-brand-300">
            <MailCheck size={22} />
          </span>
          <p className="text-sm text-muted">
            {sent.mailEnabled
              ? t("auth.check_email_body", "Si hay una cuenta con ese email, te hemos enviado un enlace para crear una contraseña nueva. Caduca en 30 minutos.")
              : t("auth.no_mail_body", "El envío de correos aún no está activo. Escribe a soporte desde el chat de ayuda y te enviaremos un enlace seguro para recuperar tu cuenta.")}
          </p>
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title={t("auth.forgot_title", "Recupera tu cuenta")}
      subtitle={t("auth.forgot_subtitle", "Te enviaremos un enlace para crear una contraseña nueva.")}
      footer={back}
    >
      <form onSubmit={onSubmit} className="space-y-4">
        <Field label={t("auth.email", "Email")}>
          <TextInput type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required autoFocus />
        </Field>
        <FormError message={error} />
        <Button type="submit" size="lg" className="w-full" loading={loading}>
          {t("auth.send_link", "Enviar enlace")}
        </Button>
      </form>
    </AuthShell>
  );
}
