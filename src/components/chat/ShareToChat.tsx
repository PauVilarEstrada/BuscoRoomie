import { tx } from "../../lib/tx";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { Check, Link2, Search, Send } from "lucide-react";
import Avatar from "../ui/Avatar";
import Modal from "../ui/Modal";
import { listConversations, sendCard, type Conversation } from "../../services/chatService";

/** Comparte un perfil o anuncio como tarjeta en una de tus conversaciones. */
export default function ShareToChat({ profileId, profileName, onClose }: { profileId: string | null; profileName?: string; onClose: () => void }) {
  const navigate = useNavigate();
  const [convs, setConvs] = useState<Conversation[]>([]);
  const [query, setQuery] = useState("");
  const [sent, setSent] = useState<Set<string>>(new Set());
  const [copied, setCopied] = useState(false);

  /** Fuera de Convivo (WhatsApp, Instagram…) con vista previa: /s/:id */
  async function shareOutside() {
    if (!profileId) return;
    const url = `${window.location.origin}/s/${profileId}`;
    if (navigator.share) {
      await navigator.share({ title: profileName ? tx("{{v0}} en Convivo", { v0: profileName }) : tx("Convivo"), url }).catch(() => undefined);
      return;
    }
    await navigator.clipboard.writeText(url).catch(() => undefined);
    setCopied(true);
  }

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
    <Modal open={profileId !== null} onClose={onClose} title={tx("Compartir {{v0}}", { v0: profileName ?? "perfil" })}>
      <button onClick={() => void shareOutside()} className="mb-3 flex w-full items-center gap-3 rounded-xl border border-line px-3 py-2.5 text-left text-sm font-medium hover:bg-surface-2">
        <span className="grid h-9 w-9 place-items-center rounded-full bg-surface-2"><Link2 size={17} /></span>
        <span className="flex-1">{copied ? tx("Enlace copiado") : tx("Compartir fuera de Convivo (WhatsApp, Instagram…)")}</span>
      </button>
      <label className="relative mb-3 block">
        <Search size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-subtle" />
        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={tx("Buscar conversación")} className="h-10 w-full rounded-full border border-line bg-surface-2 pl-10 pr-4 text-sm outline-none focus:border-brand-400" />
      </label>
      {visible.length === 0 && <p className="py-6 text-center text-sm text-muted">{tx("No tienes conversaciones donde compartirlo todavía.")}</p>}
      <ul className="max-h-80 space-y-1 overflow-y-auto">
        {visible.map((c) => (
          <li key={c.id} className="flex items-center gap-3 rounded-xl px-2 py-2 hover:bg-surface-2">
            <Avatar name={c.other.name} photos={c.other.photos} />
            <span className="min-w-0 flex-1 truncate font-medium">{c.other.name}</span>
            {sent.has(c.id) ? (
              <button onClick={() => navigate(`/app/messages/${c.id}`)} className="flex items-center gap-1 rounded-full bg-emerald-100 px-3 py-1.5 text-xs font-semibold text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300">
                <Check size={14} /> {tx("Enviado")}
              </button>
            ) : (
              <button onClick={() => void share(c)} className="flex items-center gap-1 rounded-full bg-brand-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand-700">
                <Send size={13} /> {tx("Enviar")}
              </button>
            )}
          </li>
        ))}
      </ul>
    </Modal>
  );
}
