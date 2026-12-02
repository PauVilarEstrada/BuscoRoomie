import { tx } from "../../lib/tx";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, NavLink, Outlet, useMatch, useNavigate } from "react-router";
import { Image as ImageIcon, MessageCircle, Mic, Plus, Search, Users } from "lucide-react";
import Avatar from "../../components/ui/Avatar";
import Button, { ButtonLink } from "../../components/ui/Button";
import Modal from "../../components/ui/Modal";
import { TextInput } from "../../components/ui/forms";
import { onSignal } from "../../lib/realtime";
import { shortStamp } from "../../lib/time";
import { listConversations, type Conversation } from "../../services/chatService";
import { createGroup, groupUnreadCounts, listGroups, type GroupSummary } from "../../services/groupService";
import { useProfileStore } from "../../stores/profileStore";

type Tab = "all" | "matches" | "direct" | "groups";

const SKELETON_ROWS = 6;

const TABS: { id: Tab; label: string }[] = [
  { id: "all", label: tx("Todos") },
  { id: "matches", label: tx("Matches") },
  { id: "direct", label: tx("Directos") },
  { id: "groups", label: tx("Grupos") },
];

function preview(c: Conversation, myId: string): React.ReactNode {
  const m = c.last_message;
  if (!m) return <span className="text-brand-600 dark:text-brand-300">{tx("¡Nuevo match! Saluda 👋")}</span>;
  const prefix = m.sender_id === myId ? "Tú: " : "";
  if (m.kind === "image") return <span className="inline-flex items-center gap-1">{prefix}<ImageIcon size={14} /> {tx("Foto")}</span>;
  if (m.kind === "audio") return <span className="inline-flex items-center gap-1">{prefix}<Mic size={14} /> {tx("Nota de voz")}</span>;
  if (m.kind === "deleted") return <span className="italic">{prefix}{tx("Mensaje eliminado")}</span>;
  if (m.kind === "card") return tx("{{v0}}Ha compartido un perfil", { v0: prefix });
  return `${prefix}${m.content}`;
}

/**
 * Bandeja de mensajes. En escritorio es una vista de dos paneles (lista +
 * conversación abierta); en móvil la conversación ocupa toda la pantalla.
 */
export default function Messages() {
  const profile = useProfileStore((s) => s.profile);
  const navigate = useNavigate();
  const openChat = useMatch("/app/messages/:matchId");
  const openGroup = useMatch("/app/messages/g/:groupId");
  const detailOpen = Boolean(openChat || openGroup);
  const [tab, setTab] = useState<Tab>("all");
  const [query, setQuery] = useState("");
  const [convs, setConvs] = useState<Conversation[]>([]);
  const [groups, setGroups] = useState<GroupSummary[]>([]);
  const [groupUnread, setGroupUnread] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [newOpen, setNewOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [creating, setCreating] = useState(false);

  const load = useCallback(async () => {
    const [c, g, gu] = await Promise.all([
      listConversations().catch(() => []),
      listGroups().catch(() => []),
      groupUnreadCounts().catch(() => ({})),
    ]);
    setConvs(c);
    setGroups(g);
    setGroupUnread(gu);
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
    return onSignal(() => void load());
  }, [load]);

  const items = useMemo(() => {
    const q = query.trim().toLowerCase();
    const dms = convs
      .filter((c) => tab === "all" || (tab === "matches" && c.source === "swipe") || (tab === "direct" && c.source === "direct"))
      .map((c) => ({ kind: "dm" as const, id: c.id, at: c.last_message?.created_at ?? c.created_at, name: c.other.name, c }));
    const grs = tab === "all" || tab === "groups"
      ? groups.map((g) => ({ kind: "group" as const, id: g.id, at: g.last_at ?? "", name: g.name, g }))
      : [];
    return [...dms, ...grs]
      .filter((i) => !q || i.name.toLowerCase().includes(q))
      .sort((a, b) => (b.at > a.at ? 1 : -1));
  }, [convs, groups, tab, query]);

  async function create() {
    if (!newName.trim()) return;
    setCreating(true);
    try {
      const gid = await createGroup(newName.trim());
      setNewOpen(false);
      setNewName("");
      navigate(`/app/messages/g/${gid}`);
    } finally {
      setCreating(false);
    }
  }

  const myId = profile?.id ?? "";

  return (
    <div className={`flex overflow-hidden md:h-dvh ${detailOpen ? "h-dvh" : "h-[calc(100dvh-4rem-env(safe-area-inset-bottom))]"}`}>
      <section className={`${detailOpen ? "hidden md:flex" : "flex"} w-full shrink-0 flex-col border-line bg-surface md:w-[360px] md:border-r lg:w-[400px]`}>
        <header className="space-y-3 px-4 pb-3 pt-4">
          <div className="flex items-center justify-between">
            <h1 className="text-2xl font-bold tracking-tight">{tx("Mensajes")}</h1>
            <button onClick={() => setNewOpen(true)} aria-label={tx("Nuevo grupo")} title={tx("Nuevo grupo")} className="grid h-10 w-10 place-items-center rounded-full bg-surface-2 text-fg transition hover:bg-line">
              <Plus size={20} />
            </button>
          </div>
          <label className="relative block">
            <Search size={17} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-subtle" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={tx("Buscar conversaciones")}
              aria-label={tx("Buscar conversaciones")}
              className="h-10 w-full rounded-full border border-line bg-surface-2 pl-10 pr-4 text-sm outline-none transition focus:border-brand-400 focus:bg-surface"
            />
          </label>
          <div className="scrollbar-none flex gap-1.5 overflow-x-auto" role="tablist">
            {TABS.map((t) => (
              <button
                key={t.id}
                role="tab"
                aria-selected={tab === t.id}
                onClick={() => setTab(t.id)}
                className={`h-8 shrink-0 rounded-full px-3.5 text-sm font-medium transition ${tab === t.id ? "bg-fg text-canvas" : "bg-surface-2 text-muted hover:text-fg"}`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </header>

        <div className="flex-1 overflow-y-auto px-2 pb-4">
          {loading && Array.from({ length: SKELETON_ROWS }, (_, i) => (
            <div key={i} className="flex animate-pulse items-center gap-3 px-2 py-3">
              <span className="h-12 w-12 rounded-full bg-surface-2" />
              <span className="flex-1 space-y-2"><span className="block h-3 w-1/3 rounded bg-surface-2" /><span className="block h-3 w-2/3 rounded bg-surface-2" /></span>
            </div>
          ))}

          {!loading && items.length === 0 && (
            <div className="px-6 py-16 text-center">
              <span className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-brand-50 text-brand-600 dark:bg-brand-500/10 dark:text-brand-300">
                <MessageCircle size={26} />
              </span>
              <p className="font-semibold">{query ? tx("Sin resultados") : tx("Aún no tienes conversaciones")}</p>
              <p className="mt-1 text-sm text-muted">{query ? tx("Prueba con otro nombre.") : tx("Haz match en RoomMatch o escribe desde Explorar.")}</p>
              {!query && <ButtonLink to="/app/match" size="sm" className="mt-5">{tx("Ir a RoomMatch")}</ButtonLink>}
            </div>
          )}

          <ul>
            {items.map((i) => {
              const to = i.kind === "dm" ? `/app/messages/${i.id}` : `/app/messages/g/${i.id}`;
              const unread = i.kind === "dm" ? i.c.unread : groupUnread[i.id] ?? 0;
              return (
                <li key={`${i.kind}-${i.id}`}>
                  <NavLink
                    to={to}
                    className={({ isActive }) => `flex items-center gap-3 rounded-2xl px-2.5 py-2.5 transition ${isActive ? "bg-brand-50 dark:bg-brand-500/10" : "hover:bg-surface-2"}`}
                  >
                    {i.kind === "dm" ? (
                      <Avatar name={i.c.other.name} photos={i.c.other.photos} size="lg" lastActiveAt={i.c.other.last_active_at} />
                    ) : (
                      <span className="grid h-14 w-14 shrink-0 place-items-center rounded-full bg-gradient-to-br from-brand-500 to-brand-700 text-white"><Users size={22} /></span>
                    )}
                    <span className="min-w-0 flex-1">
                      <span className="flex items-baseline justify-between gap-2">
                        <span className={`truncate ${unread ? "font-bold" : "font-semibold"}`}>{i.name}</span>
                        {i.at && <span className={`shrink-0 text-xs ${unread ? "font-semibold text-brand-600 dark:text-brand-300" : "text-subtle"}`}>{shortStamp(i.at)}</span>}
                      </span>
                      <span className="mt-0.5 flex items-center justify-between gap-2">
                        <span className={`truncate text-sm ${unread ? "font-medium text-fg" : "text-muted"}`}>
                          {i.kind === "dm" ? preview(i.c, myId) : i.g.last_message ?? `${i.g.members} miembros`}
                        </span>
                        {unread > 0 && <span className="grid h-5 min-w-5 shrink-0 place-items-center rounded-full bg-accent-500 px-1.5 text-[11px] font-bold text-white">{unread}</span>}
                      </span>
                    </span>
                  </NavLink>
                </li>
              );
            })}
          </ul>

          {(tab === "groups" || tab === "all") && !loading && (
            <Link to="/app/discover-groups" className="mx-2 mt-3 flex items-center justify-center gap-2 rounded-2xl border border-dashed border-line py-3 text-sm font-medium text-muted transition hover:bg-surface-2 hover:text-fg">
              <Users size={16} /> {tx("Descubrir grupos abiertos")}
            </Link>
          )}
        </div>
      </section>

      <section className={`${detailOpen ? "flex" : "hidden md:flex"} min-w-0 flex-1 flex-col bg-canvas`}>
        {detailOpen ? (
          <Outlet context={{ refreshInbox: load }} />
        ) : (
          <div className="m-auto max-w-xs text-center">
            <span className="mx-auto mb-4 grid h-16 w-16 place-items-center rounded-3xl bg-surface text-brand-600 dark:text-brand-300 shadow-[var(--shadow-card)]"><MessageCircle size={30} /></span>
            <p className="text-lg font-semibold">{tx("Tus conversaciones")}</p>
            <p className="mt-1 text-sm text-muted">{tx("Elige un chat de la lista para empezar a hablar.")}</p>
          </div>
        )}
      </section>

      <Modal open={newOpen} onClose={() => setNewOpen(false)} title={tx("Nuevo grupo")}>
        <p className="mb-4 text-sm text-muted">{tx("Crea un grupo para organizar el alquiler de un piso con varias personas.")}</p>
        <TextInput value={newName} onChange={(e) => setNewName(e.target.value)} placeholder={tx("Ej. Piso en Gràcia")} maxLength={60} autoFocus />
        <Button className="mt-4 w-full" onClick={() => void create()} loading={creating} disabled={!newName.trim()}>{tx("Crear grupo")}</Button>
      </Modal>
    </div>
  );
}
