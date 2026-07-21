import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, MailCheck } from "lucide-react";
import Logo from "../../components/ui/Logo";
import Button from "../../components/ui/Button";
import { supabase, isSupabaseConfigured } from "../../lib/supabase";

export default function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (!isSupabaseConfigured) { setError("Configura Supabase en el .env (ver README)."); return; }
    setLoading(true);
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/auth/reset`,
    });
    setLoading(false);
    if (error) setError(error.message);
    else setSent(true);
  }

  const inputClass =
    "w-full rounded-xl border border-zinc-300 bg-white px-4 py-2.5 text-sm outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20 dark:border-zinc-700 dark:bg-zinc-900";

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center px-4">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex justify-center"><Logo /></div>
        {sent ? (
          <div className="text-center">
            <MailCheck size={40} className="mx-auto text-brand-500" />
            <h1 className="mt-3 text-2xl font-bold">Revisa tu correo</h1>
            <p className="mt-2 text-sm text-zinc-500 dark:text-zinc-400">
              Si <strong>{email}</strong> tiene cuenta, te hemos enviado un enlace para
              restablecer la contraseña. Caduca en 1 hora.
            </p>
            <Link to="/auth/login" className="mt-6 inline-block text-sm font-semibold text-brand-500 hover:underline">
              Volver a iniciar sesión
            </Link>
          </div>
        ) : (
          <>
            <h1 className="mb-2 text-center text-2xl font-bold">¿Olvidaste tu contraseña?</h1>
            <p className="mb-6 text-center text-sm text-zinc-500 dark:text-zinc-400">
              Te enviaremos un enlace para crear una nueva.
            </p>
            <form onSubmit={submit} className="flex flex-col gap-3">
              <input type="email" required placeholder="Tu correo electrónico" value={email}
                onChange={(e) => setEmail(e.target.value)} className={inputClass} />
              {error && <p className="text-sm text-red-500">{error}</p>}
              <Button type="submit" disabled={loading} className="w-full">
                {loading ? "Enviando…" : "Enviar enlace"}
              </Button>
            </form>
            <Link to="/auth/login" className="mt-6 inline-flex items-center gap-1.5 text-sm text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100">
              <ArrowLeft size={16} /> Volver
            </Link>
          </>
        )}
      </div>
    </div>
  );
}
