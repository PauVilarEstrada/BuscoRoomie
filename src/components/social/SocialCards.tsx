import { useEffect, useState } from "react";
import { Check, Copy, Gift, Heart, LogOut, Rocket, Share2, Users } from "lucide-react";
import Avatar from "../ui/Avatar";
import Button from "../ui/Button";
import {
  createSquadInvite, getBoostState, getMySquad, getReferralCode, leaveSquad, type BoostState, type MySquad, type SquadKind,
} from "../../services/socialService";
import { rpc } from "../../lib/api";

const COPIED_MS = 1800;

async function shareOrCopy(url: string, text: string): Promise<"shared" | "copied"> {
  if (navigator.share) {
    try {
      await navigator.share({ title: "Convivo", text, url });
      return "shared";
    } catch {
      /* cancelado: se copia */
    }
  }
  await navigator.clipboard?.writeText(url);
  return "copied";
}

/** Buscar piso en pareja o con amigos (hasta 3 personas) como una sola unidad. */
function SquadCard() {
  const [squad, setSquad] = useState<MySquad | null | undefined>(undefined);
  const [invite, setInvite] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = async () => setSquad(await getMySquad());
  useEffect(() => {
    void load();
  }, []);

  async function makeInvite(kind: SquadKind) {
    setBusy(true);
    try {
      const url = await createSquadInvite(kind);
      setInvite(url);
      await load();
      if ((await shareOrCopy(url, "Busquemos piso juntos en Convivo")) === "copied") {
        setCopied(true);
        window.setTimeout(() => setCopied(false), COPIED_MS);
      }
    } finally {
      setBusy(false);
    }
  }

  async function leave() {
    if (!window.confirm("¿Dejar de buscar en grupo? Volverás a aparecer solo/a.")) return;
    await leaveSquad();
    setInvite(null);
    await load();
  }

  if (squad === undefined) return <div className="card h-32 animate-pulse" />;
  const full = squad ? squad.members.length >= squad.capacity : false;

  return (
    <section className="card p-5">
      <h2 className="flex items-center gap-2 font-semibold"><Users size={18} className="text-brand-600 dark:text-brand-300" /> Buscar acompañado</h2>
      {!squad ? (
        <>
          <p className="mt-1 text-sm text-muted">Busca piso como una unidad: tu tarjeta mostrará con quién vas y los anunciantes sabrán cuántas habitaciones necesitáis.</p>
          <div className="mt-4 grid gap-2 sm:grid-cols-2">
            <Button variant="outline" onClick={() => void makeInvite("couple")} loading={busy}><Heart size={16} /> En pareja</Button>
            <Button variant="outline" onClick={() => void makeInvite("friends")} loading={busy}><Users size={16} /> Con amigos (hasta 3)</Button>
          </div>
        </>
      ) : (
        <>
          <p className="mt-1 text-sm text-muted">
            {squad.kind === "couple" ? "Buscáis en pareja." : `Buscáis entre amigos (${squad.members.length} de ${squad.capacity}).`}
          </p>
          <ul className="mt-3 flex flex-wrap gap-2">
            {squad.members.map((m) => (
              <li key={m.id} className="flex items-center gap-2 rounded-full bg-surface-2 py-1 pl-1 pr-3 text-sm">
                <Avatar name={m.name} photos={m.photos} size="sm" /> {m.name}
              </li>
            ))}
          </ul>
          <div className="mt-4 flex flex-wrap gap-2">
            {!full && (
              <Button size="sm" onClick={() => void makeInvite(squad.kind)} loading={busy}>
                {copied ? <Check size={15} /> : <Share2 size={15} />} {copied ? "Enlace copiado" : "Invitar"}
              </Button>
            )}
            <Button size="sm" variant="ghost" onClick={() => void leave()}><LogOut size={15} /> Salir</Button>
          </div>
          {invite && !full && <p className="mt-2 break-all text-xs text-subtle">{invite}</p>}
        </>
      )}
    </section>
  );
}

/** Programa de invitaciones con recompensa visible: un Boost extra de 24 h por amigo. */
function InviteCard() {
  const [code, setCode] = useState<string | null>(null);
  const [state, setState] = useState<BoostState | null>(null);
  const [copied, setCopied] = useState(false);
  const [boosting, setBoosting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const load = async () => {
    const [c, s] = await Promise.all([getReferralCode().catch(() => null), getBoostState()]);
    setCode(c);
    setState(s);
  };
  useEffect(() => {
    void load();
  }, []);

  const url = code ? `${window.location.origin}/?ref=${code}` : "";

  async function share() {
    if (!url) return;
    if ((await shareOrCopy(url, "Únete a Convivo para encontrar piso y roomie. ¡Es gratis!")) === "copied") {
      setCopied(true);
      window.setTimeout(() => setCopied(false), COPIED_MS);
    }
  }

  async function useBoost() {
    setBoosting(true);
    setMessage(null);
    try {
      const until = await rpc<string>("activate_boost");
      setMessage(`¡Boost activo hasta las ${new Date(until).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}! Aparecerás antes en RoomMatch.`);
      await load();
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "No se pudo activar el boost.");
    } finally {
      setBoosting(false);
    }
  }

  const active = state?.active_until && new Date(state.active_until) > new Date();

  return (
    <section className="card overflow-hidden">
      <div className="bg-gradient-to-br from-brand-600 to-brand-800 p-5 text-white">
        <h2 className="flex items-center gap-2 font-semibold"><Gift size={18} /> Invita y gana Boosts</h2>
        <p className="mt-1 text-sm text-white/85">Por cada amigo que se registre con tu enlace, los dos ganáis un <b>Boost de 24 h</b>: tu perfil aparece primero en RoomMatch.</p>
        <div className="mt-4 grid grid-cols-2 gap-3 text-center">
          <div className="rounded-xl bg-white/10 py-2"><p className="text-2xl font-bold">{state?.referrals ?? 0}</p><p className="text-xs text-white/75">amigos invitados</p></div>
          <div className="rounded-xl bg-white/10 py-2"><p className="text-2xl font-bold">{state?.bonus_boosts ?? 0}</p><p className="text-xs text-white/75">Boosts disponibles</p></div>
        </div>
      </div>
      <div className="flex flex-wrap gap-2 p-5">
        <Button onClick={() => void share()} disabled={!url}>{copied ? <Check size={16} /> : <Copy size={16} />} {copied ? "Enlace copiado" : "Compartir mi enlace"}</Button>
        <Button variant="outline" onClick={() => void useBoost()} loading={boosting} disabled={Boolean(active)}>
          <Rocket size={16} /> {active ? "Boost activo" : "Usar Boost"}
        </Button>
        {message && <p className="w-full text-sm text-muted">{message}</p>}
        {!state?.used_today && <p className="w-full text-xs text-subtle">Además, tienes un Boost gratis de 30 minutos cada día.</p>}
      </div>
    </section>
  );
}

export default function SocialCards() {
  return (
    <>
      <SquadCard />
      <InviteCard />
    </>
  );
}
