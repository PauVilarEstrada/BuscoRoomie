import { useState } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { Heart } from "lucide-react";
import Logo from "../components/ui/Logo";
import Button from "../components/ui/Button";
import { acceptCouple } from "../services/socialService";
import { useAuthStore } from "../stores/authStore";
import { isSupabaseConfigured } from "../lib/supabase";

/** Enlace de emparejamiento (modo pareja): /pair/:token */
export default function PairAccept() {
  const { token } = useParams<{ token: string }>();
  const navigate = useNavigate();
  const { session } = useAuthStore();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function accept() {
    if (!token) return;
    if (isSupabaseConfigured && !session) {
      sessionStorage.setItem("br-pair-token", token);
      navigate("/auth/register");
      return;
    }
    setBusy(true); setError(null);
    try {
      await acceptCouple(token);
      navigate("/app/settings");
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo emparejar");
    } finally { setBusy(false); }
  }

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center px-4 text-center">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex justify-center"><Logo /></div>
        <span className="mx-auto mb-4 grid h-16 w-16 place-items-center rounded-2xl bg-brand-50 text-brand-500 dark:bg-brand-500/10">
          <Heart size={30} fill="currentColor" />
        </span>
        <h1 className="text-2xl font-bold">Modo pareja</h1>
        <p className="mt-2 text-sm text-zinc-500 dark:text-zinc-400">
          Alguien quiere buscar piso <strong>contigo</strong>. Al aceptar, apareceréis juntos en
          RoomMatch y podréis crear anuncios y ver los chats en común. Cada uno mantiene su perfil.
        </p>
        {error && <p className="mt-3 text-sm text-red-500">{error}</p>}
        <Button className="mt-6 w-full" disabled={busy} onClick={accept}>
          {busy ? "Emparejando…" : session ? "Aceptar y emparejarnos" : "Crear cuenta y aceptar"}
        </Button>
        <Link to="/" className="mt-4 inline-block text-sm text-zinc-400 hover:underline">Ahora no</Link>
      </div>
    </div>
  );
}
