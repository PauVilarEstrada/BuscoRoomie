import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { Heart, Users } from "lucide-react";
import AuthShell, { FormError } from "../components/auth/AuthShell";
import Avatar from "../components/ui/Avatar";
import Button from "../components/ui/Button";
import { ApiError } from "../lib/api";
import { acceptSquad, getSquadInvite, type SquadInviteInfo } from "../services/socialService";
import { useAuthStore } from "../stores/authStore";

/** Enlace de invitación para buscar piso en pareja o con amigos: /pair/:token */
export default function PairAccept() {
  const { token = "" } = useParams<{ token: string }>();
  const navigate = useNavigate();
  const { user, init } = useAuthStore();
  const [info, setInfo] = useState<SquadInviteInfo | null | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void init();
    void (async () => setInfo(await getSquadInvite(token)))();
  }, [init, token]);

  async function accept() {
    if (!user) {
      sessionStorage.setItem("br-pair-token", token);
      navigate("/auth/register");
      return;
    }
    setBusy(true);
    try {
      await acceptSquad(token);
      navigate("/app/settings?tab=actividad");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "No se pudo aceptar la invitación.");
    } finally {
      setBusy(false);
    }
  }

  if (info === undefined) return <AuthShell title="Cargando invitación…"><div className="card h-24 animate-pulse" /></AuthShell>;
  if (!info) {
    return (
      <AuthShell title="Invitación no válida" footer={<Link to="/" className="font-semibold text-brand-600 dark:text-brand-300">Ir a Convivo</Link>}>
        <p className="text-sm text-muted">El enlace ha caducado o el grupo ya está completo. Pide uno nuevo a quien te invitó.</p>
      </AuthShell>
    );
  }

  const couple = info.kind === "couple";
  return (
    <AuthShell
      title={couple ? "Buscar piso en pareja" : "Buscar piso con amigos"}
      subtitle={`${info.from.name} te invita a buscar juntos en Convivo.`}
    >
      <div className="card flex items-center gap-4 p-5">
        <Avatar name={info.from.name} photos={info.from.photos} size="lg" />
        <div className="text-sm">
          <p className="flex items-center gap-1.5 font-semibold">{couple ? <Heart size={16} className="text-accent-500" /> : <Users size={16} className="text-brand-600 dark:text-brand-300" />} {info.from.name}</p>
          <p className="text-muted">{info.members} de {info.capacity} personas en el grupo</p>
        </div>
      </div>
      <p className="mt-4 text-sm text-muted">Apareceréis juntos en las tarjetas y los anunciantes sabrán cuántas habitaciones necesitáis.</p>
      <FormError message={error} />
      <Button size="lg" className="mt-6 w-full" onClick={() => void accept()} loading={busy}>
        {user ? "Aceptar invitación" : "Crear cuenta y aceptar"}
      </Button>
    </AuthShell>
  );
}
