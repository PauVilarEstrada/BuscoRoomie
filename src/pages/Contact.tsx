import { useRef, useState, type FormEvent } from "react";
import { Link } from "react-router";
import { useTranslation } from "react-i18next";
import { ArrowLeft, CheckCircle2, Mail } from "lucide-react";
import Logo from "../components/ui/Logo";
import LanguageSelect from "../components/ui/LanguageSelect";
import Button from "../components/ui/Button";
import LegalLinks from "../components/legal/LegalLinks";
import { Field, inputClass, TextInput } from "../components/ui/forms";
import { SITE } from "../lib/site";
import { tx } from "../lib/tx";
import { useSeo } from "../lib/useSeo";
import { sendContact } from "../services/publicService";
import { ApiError } from "../lib/api";

const MIN_MESSAGE = 10;
const MAX_MESSAGE = 4000;

/** Formulario de contacto público: honeypot + prueba de trabajo + tiempo mínimo (sin captcha de terceros). */
export default function Contact() {
  const { i18n } = useTranslation();
  const lang = (i18n.resolvedLanguage ?? "es").split("-")[0] ?? "es";
  const opened = useRef(Date.now());
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState("");

  useSeo({
    title: tx("Contacto"),
    description: tx("Escríbenos: dudas, sugerencias o problemas con Convivo. Respondemos lo antes posible."),
    path: "/contacto",
  });

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const text = String(f.get("message") ?? "").trim();
    if (text.length < MIN_MESSAGE) {
      setError(tx("Cuéntanos un poco más (mínimo 10 caracteres)."));
      return;
    }
    setError("");
    setState("sending");
    try {
      await sendContact({
        name: String(f.get("name") ?? ""),
        email: String(f.get("email") ?? ""),
        subject: String(f.get("subject") ?? ""),
        message: text,
        lang,
        website: String(f.get("website") ?? ""),
        elapsed: Date.now() - opened.current,
      });
      setState("sent");
    } catch (err) {
      setState("idle");
      setError(err instanceof ApiError ? err.message : tx("No hemos podido enviar el mensaje. Inténtalo de nuevo o escribe a {{email}}.", { email: SITE.email }));
    }
  }

  return (
    <div className="mx-auto min-h-dvh max-w-xl px-4 py-6">
      <div className="mb-8 flex items-center justify-between">
        <Logo />
        <LanguageSelect compact />
      </div>
      <Link to="/" className="mb-6 inline-flex items-center gap-1.5 text-sm text-muted hover:text-fg">
        <ArrowLeft size={16} /> {tx("Volver al inicio")}
      </Link>

      <h1 className="text-3xl font-extrabold tracking-tight">{tx("Contacto")}</h1>
      <p className="mt-2 text-muted">{tx("Dudas, sugerencias o un problema: cuéntanos y te respondemos lo antes posible.")}</p>
      <a href={`mailto:${SITE.email}`} className="mt-3 inline-flex items-center gap-2 text-sm font-semibold text-brand-500 hover:underline dark:text-brand-300">
        <Mail size={16} /> {SITE.email}
      </a>

      {state === "sent" ? (
        <div role="status" data-testid="contact-sent" className="mt-8 rounded-2xl border border-line bg-surface p-6 text-center">
          <CheckCircle2 className="mx-auto text-emerald-500" size={36} />
          <h2 className="mt-3 text-lg font-bold">{tx("¡Mensaje enviado!")}</h2>
          <p className="mt-1 text-sm text-muted">{tx("Te responderemos al correo que has indicado.")}</p>
        </div>
      ) : (
        <form onSubmit={(e) => void submit(e)} className="mt-8 flex flex-col gap-4" noValidate={false}>
          <Field label={tx("Tu nombre")}>
            <TextInput name="name" required maxLength={80} autoComplete="name" />
          </Field>
          <Field label={tx("Tu email")}>
            <TextInput name="email" type="email" required maxLength={200} autoComplete="email" />
          </Field>
          <Field label={tx("Asunto")}>
            <TextInput name="subject" required maxLength={150} />
          </Field>
          <Field label={tx("Mensaje")}>
            <textarea name="message" required minLength={MIN_MESSAGE} maxLength={MAX_MESSAGE} rows={6} className={`${inputClass} h-auto py-3`} />
          </Field>
          {/* Campo trampa: las personas no lo ven; los bots lo rellenan. */}
          <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
            <input name="website" type="text" tabIndex={-1} autoComplete="off" />
          </div>
          <p className="text-xs text-subtle">
            {tx("Usaremos tus datos solo para responderte. Más información en la")}{" "}
            <Link to="/legal/privacy" className="underline">{tx("política de privacidad")}</Link>.
          </p>
          {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
          <Button type="submit" disabled={state === "sending"} data-testid="contact-submit">
            {state === "sending" ? tx("Enviando…") : tx("Enviar mensaje")}
          </Button>
        </form>
      )}

      <LegalLinks className="mt-10 border-t border-line pt-6" />
    </div>
  );
}
