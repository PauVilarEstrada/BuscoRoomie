import { useEffect, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { ArrowLeft, Users, MapPin, Euro } from "lucide-react";
import Button from "../../components/ui/Button";
import { discoverGroups, joinOpenGroup, type OpenGroup } from "../../services/groupService";
import { avatarUrl } from "../../lib/avatar";

/** Descubrir grupos abiertos que buscan gente (grupo como unidad). */
export default function DiscoverGroups() {
  const navigate = useNavigate();
  const [groups, setGroups] = useState<OpenGroup[]>([]);
  const [loading, setLoading] = useState(true);
  const [joining, setJoining] = useState<string | null>(null);

  useEffect(() => { discoverGroups().then(setGroups).finally(() => setLoading(false)); }, []);

  async function join(g: OpenGroup) {
    setJoining(g.id);
    const ok = await joinOpenGroup(g.id);
    setJoining(null);
    if (ok) navigate(`/app/groups/${g.id}`);
  }

  return (
    <div className="flex flex-col gap-4">
      <Link to="/app/messages" className="inline-flex items-center gap-1.5 text-sm text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100">
        <ArrowLeft size={16} /> Mensajes
      </Link>
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold"><Users size={22} className="text-brand-500" /> Grupos abiertos</h1>
        <p className="text-sm text-zinc-500 dark:text-zinc-400">Grupos que buscan gente para alquilar juntos. Únete al que encaje contigo.</p>
      </div>

      {loading ? (
        <div className="grid min-h-[30vh] place-items-center"><div className="h-8 w-8 animate-spin rounded-full border-2 border-brand-500 border-t-transparent" /></div>
      ) : groups.length === 0 ? (
        <p className="py-16 text-center text-sm text-zinc-500 dark:text-zinc-400">No hay grupos abiertos ahora mismo. ¡Crea el tuyo!</p>
      ) : (
        groups.map((g) => (
          <div key={g.id} className="rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="flex items-center justify-between">
              <div>
                <p className="font-bold">{g.name}</p>
                <div className="mt-0.5 flex flex-wrap gap-x-3 text-xs text-zinc-500 dark:text-zinc-400">
                  <span className="inline-flex items-center gap-1"><Users size={12} /> {g.members} miembro{g.members !== 1 ? "s" : ""}</span>
                  {g.zone && <span className="inline-flex items-center gap-1"><MapPin size={12} /> {g.zone}</span>}
                  {g.budget_pp && <span className="inline-flex items-center gap-1"><Euro size={12} /> {g.budget_pp}/persona</span>}
                </div>
              </div>
              <Button disabled={joining === g.id} onClick={() => join(g)}>{joining === g.id ? "Entrando…" : "Unirme"}</Button>
            </div>
            {g.member_previews.length > 0 && (
              <div className="mt-3 flex -space-x-2">
                {g.member_previews.slice(0, 5).map((m, i) => {
                  const url = avatarUrl(m.photos);
                  return url
                    ? <img key={i} src={url} alt="" className="h-8 w-8 rounded-full border-2 border-white object-cover dark:border-zinc-900" />
                    : <span key={i} className="grid h-8 w-8 place-items-center rounded-full border-2 border-white bg-brand-100 text-xs font-bold text-brand-600 dark:border-zinc-900">{m.name[0]}</span>;
                })}
              </div>
            )}
          </div>
        ))
      )}
    </div>
  );
}
