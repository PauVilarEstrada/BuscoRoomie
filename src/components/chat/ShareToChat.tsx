import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Check, Search, Send } from "lucide-react";
import Avatar from "../ui/Avatar";
import Modal from "../ui/Modal";
import { listConversations, sendCard, type Conversation } from "../../services/chatService";

/** Comparte un perfil o anuncio como tarjeta en una de tus conversaciones. */
export default function ShareToChat({ profileId, profileName, onClose }: { profileId: string | null; profileName?: string; onClose: () => void }) {
  const navigate = useNavigate();
  const [convs, setConvs] = useState<Conversation[]>([]);
  const [query, setQuery] = useState("");
  const [sent, setSent] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (!profileId) return;
    setSent(new Set());
    void (async () => setConvs(await listConversations().catch(() => [])))();
  }, [profileId]);

  const visible = convs.filter((c) => c.other.id !== profileId && c.other.name.toLowerCase().includes(query.trim().toLowerCase()));

  async function share(c: Conversation) {
    if (!profileId) return;
    await sendCard(c.id, profileId);
    setSent((s) => new Set(s).add(c.id));
  }

  return (
    <Modal open={profileId !== null} onClose={onClose} title={`Compartir ${profileName ?? "perfil"}`}>
      <label className="relative mb-3 block">
        <Search size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-subtle" />
        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar conversación" className="h-10 w-full rounded-full border border-line bg-surface-2 pl-10 pr-4 text-sm outline-none focus:border-brand-400" />
      </label>
      {visible.length === 0 && <p className="py-6 text-center text-sm text-muted">No tienes conversaciones donde compartirlo todavía.</p>}
      <ul className="max-h-80 space-y-1 overflow-y-auto">
        {visible.map((c) => (
          <li key={c.id} className="flex items-center gap-3 rounded-xl px-2 py-2 hover:bg-surface-2">
            <Avatar name={c.other.name} photos={c.other.photos} />
            <span className="min-w-0 flex-1 truncate font-medium">{c.other.name}</span>
            {sent.has(c.id) ? (
              <button onClick={() => navigate(`/app/messages/${c.id}`)} className="flex items-center gap-1 rounded-full bg-emerald-100 px-3 py-1.5 text-xs font-semibold text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300">
                <Check size={14} /> Enviado
              </button>
            ) : (
              <button onClick={() => void share(c)} className="flex items-center gap-1 rounded-full bg-brand-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand-700">
                <Send size={13} /> Enviar
              </button>
            )}
          </li>
        ))}
      </ul>
    </Modal>
  );
}
