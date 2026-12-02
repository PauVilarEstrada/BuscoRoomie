import { tx } from "../../lib/tx";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { HeartHandshake, Lock, MessageCircle, ShieldCheck } from "lucide-react";
import Logo, { LogoMark } from "../ui/Logo";

const POINTS = [
  { icon: HeartHandshake, key: "auth.shell.p1", text: tx("Compatibilidad real: hábitos, horarios y presupuesto.") },
  { icon: MessageCircle, key: "auth.shell.p2", text: tx("Chat privado solo cuando los dos queréis hablar.") },
  { icon: ShieldCheck, key: "auth.shell.p3", text: tx("Perfiles verificados y moderación activa.") },
];

/** Marco común de las pantallas de acceso: panel de marca en escritorio + formulario. */
export default function AuthShell({ title, subtitle, children, footer }: {
  title: string;
  subtitle?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
}) {
  const { t } = useTranslation();
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1.05fr_1fr]">
      <aside className="relative hidden overflow-hidden bg-brand-950 p-12 text-white lg:flex lg:flex-col">
        <div className="absolute -left-32 -top-32 h-96 w-96 rounded-full bg-brand-500/40 blur-3xl" aria-hidden />
        <div className="absolute -bottom-40 right-0 h-[28rem] w-[28rem] rounded-full bg-accent-500/25 blur-3xl" aria-hidden />
        <Link to="/" className="relative flex items-center gap-2.5" aria-label={tx("Convivo")}>
          <LogoMark className="h-9 w-9" />
          <span className="text-xl font-bold tracking-tight">convivo</span>
        </Link>
        <div className="relative mt-auto max-w-md">
          <h2 className="text-4xl font-bold leading-tight tracking-tight">
            {t("auth.shell.title", "Encuentra con quién vivir, no solo dónde.")}
          </h2>
          <ul className="mt-8 space-y-4">
            {POINTS.map(({ icon: Icon, key, text }) => (
              <li key={key} className="flex items-start gap-3 text-white/85">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-white/10"><Icon size={18} /></span>
                <span className="pt-1.5 text-[15px]">{t(key, text)}</span>
              </li>
            ))}
          </ul>
        </div>
        <p className="relative mt-12 flex items-center gap-2 text-xs text-white/50">
          <Lock size={12} /> {t("auth.shell.privacy", "Tus datos se quedan en Convivo. Sin terceros ni publicidad personalizada.")}
        </p>
      </aside>

      <main className="flex flex-col px-5 py-8 sm:px-10">
        <div className="lg:hidden"><Logo /></div>
        <div className="mx-auto my-auto w-full max-w-[400px] py-10">
          <h1 className="text-[28px] font-bold leading-tight tracking-tight">{title}</h1>
          {subtitle && <p className="mt-2 text-[15px] text-muted">{subtitle}</p>}
          <div className="mt-8">{children}</div>
          {footer && <div className="mt-8 text-center text-sm text-muted">{footer}</div>}
        </div>
      </main>
    </div>
  );
}

/** Mensaje de error de formulario, anunciado a lectores de pantalla. */
export function FormError({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">
      {message}
    </p>
  );
}
