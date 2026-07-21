import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { MessageCircle, Users, Plus } from "lucide-react";
import { listConversations, getUnreadCounts, type Conversation } from "../../services/chatService";
import { listGroups, createGroup, groupUnreadCounts, type GroupSummary } from "../../services/groupService";
import Modal from "../../components/ui/Modal";
import Button from "../../components/ui/Button";
import { TextInput } from "../../components/ui/forms";
import { avatarUrl } from "../../lib/avatar";
import { useProfileStore } from "../../stores/profileStore";

type Tab = "matches" | "directos" | "grupos";

function Avatar({ conv }: { conv: Conversation }) {
  const url = avatarUrl(conv.other.photos);
  return url ? (
    <img src={url} alt="" className="h-12 w-12 rounded-full object-cover" />
  ) : (
    <span className="grid h-12 w-12 place-items-center rounded-full bg-brand-50 text-lg font-bold text-brand-500 dark:bg-brand-500/10">
      {conv.other.name[0]}
    </span>
  );
}

export default function Messages() {
  const profile = useProfileStore((s) => s.profile);
  const navigate = useNavigate();
  const [tab, setTab] = useState<Tab>("matches");
  const [convs, setConvs] = useState<Conversation[]>([]);
  const [unread, setUnread] = useState<Map<string, number>>(new Map());
  const [groups, setGroups] = useState<GroupSummary[]>([]);
  const [groupUnread, setGroupUnread] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [newOpen, setNewOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    if (!profile) return;
    Promise.all([listConversations(profile.id), getUnreadCounts(), listGroups(), groupUnreadCounts()])
      .then(([c, u, g, gu]) => { setConvs(c); setUnread(u); setGroups(g); setGroupUnread(gu); })
      .finally(() => setLoading(false));
  }, [profile]);

  async function create() {
    if (!newName.trim()) return;
    setCreating(true);
    try {
      const gid = await createGroup(newName.trim());
      navigate(`/app/groups/${gid}`);
    } finally { setCreating(false); }
  }

  const filtered = convs.filter((c) =>
    tab === "matches" ? c.match.source === "swipe" : c.match.source === "direct"
  );
  const unreadOf = (id: string) => unread.get(id) ?? 0;
  const tabUnread = (source: "swipe" | "direct") =>
    convs.filter((c) => c.match.source === source).reduce((s, c) => s + unreadOf(c.match.id), 0);

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-bold">Mensajes</h1>

      {/* Tabs: Matches (RoomMatch) · Directos (Feed) · Grupos */}
      <div className="flex rounded-xl bg-zinc-100 p-1 dark:bg-zinc-800">
        {(["matches", "directos", "grupos"] as Tab[]).map((tKey) => {
          const n = tKey === "grupos" ? 0 : tabUnread(tKey === "matches" ? "swipe" : "direct");
          return (
            <button key={tKey} onClick={() => setTab(tKey)}
              className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg py-2 text-sm font-semibold capitalize transition ${
                tab === tKey ? "bg-white shadow-sm dark:bg-zinc-900" : "text-zinc-500"
              }`}>
              {tKey}
              {n > 0 && (
                <span className="grid h-5 min-w-5 place-items-center rounded-full bg-brand-500 px-1 text-[10px] font-bold text-white">
                  {n}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Grupos */}
      {tab === "grupos" ? (
        <div className="flex flex-col gap-3">
          <div className="flex gap-2">
            <Button onClick={() => setNewOpen(true)}><Plus size={16} /> Crear grupo</Button>
            <Link to="/app/discover-groups"><Button variant="secondary"><Users size={16} /> Grupos abiertos</Button></Link>
          </div>
          {groups.length === 0 ? (
            <div className="flex min-h-[35vh] flex-col items-center justify-center gap-3 text-center">
              <Users size={40} className="text-zinc-300 dark:text-zinc-700" />
              <p className="max-w-xs text-sm text-zinc-500 dark:text-zinc-400">
                Crea un grupo para buscar piso en equipo e invita a gente con un enlace. Ideal para la modalidad "Busco grupo".
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-zinc-100 dark:divide-zinc-800">
              {groups.map((g) => (
                <li key={g.id}>
                  <Link to={`/app/groups/${g.id}`} className="flex items-center gap-3 py-3">
                    <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-brand-50 text-brand-500 dark:bg-brand-500/10">
                      <Users size={22} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold">{g.name}</p>
                      <p className={`truncate text-sm ${groupUnread[g.id] ? "font-semibold text-zinc-800 dark:text-zinc-200" : "text-zinc-500 dark:text-zinc-400"}`}>
                        {g.last_message ?? `${g.members} miembro${g.members !== 1 ? "s" : ""}`}
                      </p>
                    </div>
                    {groupUnread[g.id] > 0 && (
                      <span className="grid h-5 min-w-5 place-items-center rounded-full bg-brand-500 px-1.5 text-[10px] font-bold text-white">
                        {groupUnread[g.id]}
                      </span>
                    )}
                  </Link>
                </li>
              ))}
            </ul>
          )}

          <Modal open={newOpen} onClose={() => setNewOpen(false)}>
            <h2 className="text-lg font-bold">Nuevo grupo</h2>
            <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">Ponle un nombre y luego invita a tu gente.</p>
            <TextInput className="mt-4" placeholder="Ej. Piso Gràcia septiembre" value={newName}
              onChange={(e) => setNewName(e.target.value)} />
            <div className="mt-5 flex gap-3">
              <Button variant="secondary" className="flex-1" onClick={() => setNewOpen(false)}>Cancelar</Button>
              <Button className="flex-1" disabled={creating || !newName.trim()} onClick={create}>
                {creating ? "Creando…" : "Crear"}
              </Button>
            </div>
          </Modal>
        </div>
      ) : loading ? (
        <div className="grid min-h-[40vh] place-items-center">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-brand-500 border-t-transparent" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex min-h-[40vh] flex-col items-center justify-center gap-3 text-center">
          <MessageCircle size={40} className="text-zinc-300 dark:text-zinc-700" />
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            {tab === "matches"
              ? "Aún no tienes matches. ¡Dale caña al RoomMatch! 🔥"
              : "No tienes chats directos. Escribe a alguien desde Explorar."}
          </p>
        </div>
      ) : (
        <ul className="divide-y divide-zinc-100 dark:divide-zinc-800">
          {filtered.map((c, i) => {
            const n = unreadOf(c.match.id);
            return (
              <motion.li key={c.match.id}
                initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.04, duration: 0.25 }}>
                <Link to={`/app/messages/${c.match.id}`} className="flex items-center gap-3 py-3">
                  <Avatar conv={c} />
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">{c.other.name}</p>
                    <p className={`truncate text-sm ${n > 0 ? "font-semibold text-zinc-800 dark:text-zinc-200" : "text-zinc-500 dark:text-zinc-400"}`}>
                      {c.lastMessage
                        ? c.lastMessage.content
                        : c.match.source === "swipe"
                          ? "¡Habéis hecho match! Di hola 👋"
                          : "Conversación iniciada"}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    {c.lastMessage && (
                      <span className="text-xs text-zinc-400">
                        {new Date(c.lastMessage.created_at).toLocaleDateString("es-ES", { day: "numeric", month: "short" })}
                      </span>
                    )}
                    {n > 0 && (
                      <span className="grid h-5 min-w-5 place-items-center rounded-full bg-brand-500 px-1.5 text-[10px] font-bold text-white">
                        {n}
                      </span>
                    )}
                  </div>
                </Link>
              </motion.li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
