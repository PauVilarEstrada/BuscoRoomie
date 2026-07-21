import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import Logo from "../../components/ui/Logo";
import Button from "../../components/ui/Button";
import { supabase } from "../../lib/supabase";

/** Página a la que llega el enlace del email (Supabase abre sesión de recuperación). */
export default function ResetPassword() {
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (password.length < 6) { setError("Mínimo 6 caracteres."); return; }
    if (password !== confirm) { setError("Las contraseñas no coinciden."); return; }
    setLoading(true);
    const { error } = await supabase.auth.updateUser({ password });
    setLoading(false);
    if (error) setError(error.message);
    else navigate("/app");
  }

  const inputClass =
    "w-full rounded-xl border border-zinc-300 bg-white px-4 py-2.5 text-sm outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20 dark:border-zinc-700 dark:bg-zinc-900";

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center px-4">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex justify-center"><Logo /></div>
        <h1 className="mb-6 text-center text-2xl font-bold">Nueva contraseña</h1>
        <form onSubmit={submit} className="flex flex-col gap-3">
          <input type="password" required minLength={6} placeholder="Nueva contraseña" value={password}
            onChange={(e) => setPassword(e.target.value)} className={inputClass} />
          <input type="password" required minLength={6} placeholder="Repite la contraseña" value={confirm}
            onChange={(e) => setConfirm(e.target.value)} className={inputClass} />
          {error && <p className="text-sm text-red-500">{error}</p>}
          <Button type="submit" disabled={loading} className="w-full">
            {loading ? "Guardando…" : "Cambiar contraseña"}
          </Button>
        </form>
      </div>
    </div>
  );
}
