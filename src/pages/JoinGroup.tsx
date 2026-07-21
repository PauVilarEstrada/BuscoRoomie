import { useEffect, useState } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { Users } from "lucide-react";
import Logo from "../components/ui/Logo";
import Button from "../components/ui/Button";
import { getInvite, joinGroup, type InviteInfo } from "../services/groupService";
import { useAuthStore } from "../stores/authStore";
import { isSupabaseConfigured } from "../lib/supabase";

/** Pantalla a la que llega el enlace de invitación /join/:token */
export default function JoinGroup() {
  const { token } = useParams<{ token: string }>();
  const navigate = useNavigate();
  const { session } = useAuthStore();
  const [info, setInfo] = useState<InviteInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [joining, setJoining] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    getInvite(token).then(setInfo).finally(() => setLoading(false));
  }, [token]);

  async function join() {
    if (!token) return;
    // Si no hay sesión, guardamos el destino y mandamos a registro/login
    if (isSupabaseConfigured && !session) {
      sessionStorage.setItem("br-join-token", token);
      navigate("/auth/register");
      return;
    }
    setJoining(true);
    setError(null);
    try {
      const gid = await joinGroup(token);
      navigate(`/app/groups/${gid}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo unir al grupo");
    } finally {
      setJoining(false);
    }
  }

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center px-4">
      <div className="w-full max-w-sm text-center">
        <div className="mb-8 flex justify-center"><Logo /></div>
        {loading ? (
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-brand-500 border-t-transparent mx-auto" />
        ) : !info ? (
          <>
            <h1 className="text-2xl font-bold">Invitación no válida</h1>
            <p className="mt-2 text-sm text-zinc-500 dark:text-zinc-400">Este enlace no existe.</p>
            <Link to="/" className="mt-6 inline-block text-sm font-semibold text-brand-500 hover:underline">Ir al inicio</Link>
          </>
        ) : info.expired ? (
          <>
            <h1 className="text-2xl font-bold">Invitación caducada</h1>
            <p className="mt-2 text-sm text-zinc-500 dark:text-zinc-400">Pide a tus roomies un enlace nuevo.</p>
          </>
        ) : (
          <>
            <span className="mx-auto mb-4 grid h-16 w-16 place-items-center rounded-2xl bg-brand-50 text-brand-500 dark:bg-brand-500/10 dark:text-brand-400">
              <Users size={30} />
            </span>
            <h1 className="text-2xl font-bold">Te han invitado a un grupo</h1>
            <p className="mt-2 text-sm text-zinc-500 dark:text-zinc-400">
              <strong>{info.name}</strong> · {info.members} miembro{info.members !== 1 ? "s" : ""}. Únete para buscar piso juntos.
            </p>
            {error && <p className="mt-3 text-sm text-red-500">{error}</p>}
            <Button className="mt-6 w-full" disabled={joining} onClick={join}>
              {joining ? "Uniéndote…" : session ? "Unirme al grupo" : "Crear cuenta y unirme"}
            </Button>
          </>
        )}
      </div>
    </div>
  );
}
