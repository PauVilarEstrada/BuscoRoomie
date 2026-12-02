import { tx } from "../../lib/tx";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useNavigate, useOutletContext, useParams } from "react-router";
import { ArrowLeft, Check, Copy, LogOut, Pencil, PartyPopper, ScrollText, UserMinus, UserPlus, Users, X } from "lucide-react";
import Composer, { type ComposerContext } from "../../components/chat/Composer";
import MessageBubble, { type BubbleMessage } from "../../components/chat/MessageBubble";
import Avatar from "../../components/ui/Avatar";
import Button from "../../components/ui/Button";
import Modal from "../../components/ui/Modal";
import { inputClass, TextInput, Toggle } from "../../components/ui/forms";
import { dayLabel, isSameDay } from "../../lib/time";
import {
  createInviteLink, deleteGroupMessage, getGroupInfo, getGroupMembers, getGroupMessages, leaveGroup, markGroupRead,
  removeMember, renameGroup, sendGroupImage, sendGroupMessage, setGroupLooking, subscribeToGroup, toggleGroupReaction,
  updateGroupMeta, type GroupMember, type GroupMessage,
} from "../../services/groupService";
import { useProfileStore } from "../../stores/profileStore";

const COPIED_MS = 1500;
const PREVIEW_CHARS = 80;
const DATETIME_LOCAL_LENGTH = 16; // "YYYY-MM-DDTHH:mm"

export default function GroupChat() {
  const { groupId = "" } = useParams<{ groupId: string }>();
  const navigate = useNavigate();
  const outlet = useOutletContext<{ refreshInbox?: () => void } | undefined>();
  const me = useProfileStore((s) => s.profile);
  const myId = me?.id ?? "";
  const [members, setMembers] = useState<GroupMember[]>([]);
  const [messages, setMessages] = useState<GroupMessage[]>([]);
  const [name, setName] = useState(tx("Grupo"));
  const [ownerId, setOwnerId] = useState<string | null>(null);
  const [context, setContext] = useState<ComposerContext | null>(null);
  const [busy, setBusy] = useState(false);
  const [lightbox, setLightbox] = useState<string | null>(null);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteUrl, setInviteUrl] = useState("");
  const [copied, setCopied] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const [newName, setNewName] = useState("");
  const [metaOpen, setMetaOpen] = useState(false);
  const [rules, setRules] = useState("");
  const [hwAt, setHwAt] = useState("");
  const [hwNote, setHwNote] = useState("");
  const [looking, setLooking] = useState(true);
  const [zone, setZone] = useState("");
  const [budget, setBudget] = useState<number | "">("");
  const scroller = useRef<HTMLDivElement>(null);

  const isOwner = Boolean(me) && myId === ownerId;

  const refresh = useCallback(async () => {
    const page = await getGroupMessages(groupId).catch(() => null);
    if (page) setMessages(page.messages);
    void markGroupRead(groupId);
  }, [groupId]);

  useEffect(() => {
    void (async () => {
      const [g, ms] = await Promise.all([getGroupInfo(groupId), getGroupMembers(groupId)]);
      if (g) {
        setName(g.name); setOwnerId(g.owner_id); setNewName(g.name);
        setRules(g.house_rules ?? ""); setHwNote(g.housewarming_note ?? "");
        setHwAt(g.housewarming_at ? g.housewarming_at.slice(0, DATETIME_LOCAL_LENGTH) : "");
        setLooking(g.looking ?? true); setZone(g.zone ?? ""); setBudget(g.budget_pp ?? "");
      }
      setMembers(ms);
      await refresh();
      outlet?.refreshInbox?.();
    })();
  }, [groupId]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => subscribeToGroup(groupId, () => void refresh()), [groupId, refresh]);

  useLayoutEffect(() => {
    if (scroller.current) scroller.current.scrollTop = scroller.current.scrollHeight;
  }, [messages]);

  const nameOf = useCallback((id: string) => (id === myId ? tx("Tú") : members.find((m) => m.id === id)?.name ?? tx("Alguien")), [members, myId]);

  async function send(text: string) {
    setBusy(true);
    try {
      await sendGroupMessage(groupId, text, context?.kind === "reply" ? context.id : null);
      setContext(null);
      await refresh();
    } finally {
      setBusy(false);
    }
  }

  async function sendImg(file: File) {
    setBusy(true);
    try {
      await sendGroupImage(groupId, file);
      await refresh();
    } finally {
      setBusy(false);
    }
  }

  const react = useCallback(async (m: BubbleMessage, emoji: string) => {
    await toggleGroupReaction(m.id, emoji);
    await refresh();
  }, [refresh]);

  const remove = useCallback(async (m: BubbleMessage) => {
    if (!window.confirm(tx("¿Eliminar este mensaje para todos?"))) return;
    await deleteGroupMessage(m.id);
    await refresh();
  }, [refresh]);

  async function doRename() {
    if (!newName.trim()) return;
    await renameGroup(groupId, newName.trim());
    setName(newName.trim());
    setRenaming(false);
  }

  async function expel(userId: string) {
    await removeMember(groupId, userId);
    setMembers((ms) => ms.filter((m) => m.id !== userId));
  }

  async function saveMeta() {
    await updateGroupMeta(groupId, rules, hwAt ? new Date(hwAt).toISOString() : null, hwNote);
    await setGroupLooking(groupId, looking, zone, budget === "" ? null : budget);
    setMetaOpen(false);
  }

  async function openInvite() {
    setInviteOpen(true);
    if (!inviteUrl) setInviteUrl(await createInviteLink(groupId));
  }

  async function copy() {
    await navigator.clipboard.writeText(inviteUrl);
    setCopied(true);
    window.setTimeout(() => setCopied(false), COPIED_MS);
  }

  async function exit() {
    if (!window.confirm(tx("¿Salir del grupo?"))) return;
    await leaveGroup(groupId);
    outlet?.refreshInbox?.();
    navigate("/app/messages");
  }

  return (
    <div className="relative flex h-full min-h-0 flex-1 flex-col">
      <header className="z-10 flex items-center gap-3 border-b border-line bg-surface/90 px-2 py-2 backdrop-blur-xl sm:px-4">
        <button onClick={() => navigate("/app/messages")} aria-label={tx("Volver")} className="grid h-10 w-10 place-items-center rounded-full text-muted hover:bg-surface-2 md:hidden">
          <ArrowLeft size={20} />
        </button>
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-gradient-to-br from-brand-500 to-brand-700 text-white"><Users size={20} /></span>
        <button onClick={() => isOwner && setRenaming(true)} className="min-w-0 flex-1 text-left">
          <span className="flex items-center gap-1.5 truncate font-semibold">{name} {isOwner && <Pencil size={13} className="text-subtle" />}</span>
          <span className="block truncate text-xs text-muted">{members.map((m) => m.name).join(", ") || tx("Cargando miembros…")}</span>
        </button>
        <button onClick={() => setMetaOpen(true)} aria-label={tx("Reglas y housewarming")} title={tx("Reglas de la casa")} className="grid h-10 w-10 place-items-center rounded-full text-muted hover:bg-surface-2 hover:text-fg"><ScrollText size={19} /></button>
        <button onClick={() => void openInvite()} aria-label={tx("Invitar")} title={tx("Invitar")} className="grid h-10 w-10 place-items-center rounded-full text-muted hover:bg-surface-2 hover:text-fg"><UserPlus size={19} /></button>
        <button onClick={() => void exit()} aria-label={tx("Salir del grupo")} title={tx("Salir del grupo")} className="grid h-10 w-10 place-items-center rounded-full text-muted hover:bg-surface-2 hover:text-red-600"><LogOut size={19} /></button>
      </header>

      <div ref={scroller} className="flex-1 overflow-y-auto px-3 py-4 sm:px-6" role="log" aria-live="polite">
        {messages.length === 0 && (
          <div className="mx-auto mt-10 max-w-xs text-center text-sm text-muted">
            <PartyPopper className="mx-auto mb-3 text-brand-500 dark:text-brand-300" />
            {tx("Aquí empieza el grupo. Presentaos y acordad zona y presupuesto.")}
          </div>
        )}
        {messages.map((m, i) => {
          const prev = messages[i - 1];
          const next = messages[i + 1];
          const newDay = !prev || !isSameDay(prev.created_at, m.created_at);
          const first = newDay || prev?.sender_id !== m.sender_id;
          const last = !next || next.sender_id !== m.sender_id;
          return (
            <div key={m.id}>
              {newDay && (
                <div className="my-3 flex justify-center">
                  <span className="rounded-full border border-line bg-surface px-3 py-1 text-xs font-medium capitalize text-muted">{dayLabel(m.created_at)}</span>
                </div>
              )}
              <div className={`flex items-end gap-2 ${m.sender_id === myId ? "justify-end" : ""}`}>
                {m.sender_id !== myId && (last
                  ? <Avatar name={nameOf(m.sender_id)} photos={members.find((x) => x.id === m.sender_id)?.photos} size="sm" className="mb-2" />
                  : <span className="w-9 shrink-0" />)}
                <div className="min-w-0 flex-1">
                  <MessageBubble
                    m={m}
                    mine={m.sender_id === myId}
                    myId={myId}
                    first={first}
                    last={last}
                    senderName={nameOf(m.sender_id)}
                    replyName={nameOf}
                    onReply={(x) => setContext({ kind: "reply", id: x.id, label: tx("Respondiendo a {{v0}}", { v0: nameOf(x.sender_id) }), preview: x.content.slice(0, PREVIEW_CHARS) || tx("📷 Foto") })}
                    onReact={(x, e) => void react(x, e)}
                    onDelete={(x) => void remove(x)}
                    onOpenImage={setLightbox}
                    onJumpTo={(id) => document.getElementById(`msg-${id}`)?.scrollIntoView({ behavior: "smooth", block: "center" })}
                  />
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <Composer
        onSend={(text) => void send(text)}
        onImage={(f) => void sendImg(f)}
        context={context}
        onCancelContext={() => setContext(null)}
        disabled={busy}
        placeholder={tx("Mensaje al grupo")}
      />

      {lightbox && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/90 p-4" onClick={() => setLightbox(null)} role="dialog" aria-label={tx("Imagen")}>
          <button className="absolute right-4 top-4 grid h-10 w-10 place-items-center rounded-full bg-white/10 text-white" aria-label={tx("Cerrar")}><X size={20} /></button>
          <img src={lightbox} alt="" className="max-h-full max-w-full rounded-lg object-contain" />
        </div>
      )}

      {/* Modal de invitación */}
      <Modal open={inviteOpen} onClose={() => setInviteOpen(false)}>
        <h2 className="text-lg font-bold">{tx("Invitar al grupo")}</h2>
        <p className="mt-2 text-sm text-muted">
          {tx("Comparte este enlace. Quien lo abra podrá unirse al grupo (caduca en 7 días).")}
        </p>
        <div className="mt-4 flex gap-2">
          <input readOnly value={inviteUrl || "Generando…"} className={inputClass} onFocus={(e) => e.target.select()} />
          <button onClick={() => void copy()} disabled={!inviteUrl} aria-label={tx("Copiar")}
            className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-brand-500 text-white transition hover:bg-brand-600 disabled:opacity-50">
            {copied ? <Check size={18} /> : <Copy size={18} />}
          </button>
        </div>
        {/* Miembros actuales */}
        <div className="mt-5">
          <p className="mb-2 text-xs font-bold uppercase tracking-wider text-subtle">
            {members.length} miembro{members.length !== 1 ? "s" : ""}
          </p>
          <div className="flex flex-wrap gap-2">
            {members.map((m) => {
              return (
                <span key={m.id} className="inline-flex items-center gap-1.5 rounded-full bg-surface-2 py-1 pl-1 pr-2 text-sm">
                  <Avatar name={m.name} photos={m.photos} size="sm" />
                  {m.name}
                  {isOwner && m.id !== me?.id && (
                    <button onClick={() => void expel(m.id)} aria-label={tx("Expulsar a {{v0}}", { v0: m.name })}
                      className="ml-0.5 text-subtle hover:text-red-500"><UserMinus size={14} /></button>
                  )}
                </span>
              );
            })}
          </div>
        </div>
        <Button className="mt-5 w-full" onClick={() => setInviteOpen(false)}>{tx("Listo")}</Button>
      </Modal>

      {/* Modal reglas de la casa + housewarming */}
      <Modal open={metaOpen} onClose={() => setMetaOpen(false)}>
        {isOwner && (
          <div className="mb-4 rounded-xl border border-line p-3">
            <Toggle label={tx("Grupo abierto (aparece en 'Grupos abiertos')")} checked={looking} onChange={setLooking} />
            {looking && (
              <div className="mt-2 grid grid-cols-2 gap-2">
                <TextInput placeholder={tx("Zona objetivo")} value={zone} onChange={(e) => setZone(e.target.value)} />
                <TextInput type="number" placeholder="€/persona" value={budget} onChange={(e) => setBudget(e.target.value === "" ? "" : Number(e.target.value))} />
              </div>
            )}
          </div>
        )}
        <h2 className="flex items-center gap-2 text-lg font-bold"><ScrollText size={18} /> {tx("Reglas de la casa")}</h2>
        {isOwner ? (
          <textarea rows={4} value={rules} onChange={(e) => setRules(e.target.value)}
            placeholder={tx("Ej. limpieza por turnos, invitados avisando, silencio a partir de las 23h…")}
            className={`${inputClass} mt-3`} />
        ) : (
          <p className="mt-3 whitespace-pre-wrap text-sm text-muted">{rules || tx("El grupo aún no ha definido las reglas.")}</p>
        )}

        <h2 className="mt-5 flex items-center gap-2 text-lg font-bold"><PartyPopper size={18} /> {tx("Housewarming")}</h2>
        {isOwner ? (
          <div className="mt-3 flex flex-col gap-2">
            <input type="datetime-local" value={hwAt} onChange={(e) => setHwAt(e.target.value)} className={inputClass} />
            <TextInput value={hwNote} onChange={(e) => setHwNote(e.target.value)} placeholder={tx("Nota (ej. ¡fiesta de bienvenida en el piso!)")} />
          </div>
        ) : (
          <p className="mt-3 text-sm text-muted">
            {hwAt ? <>📅 {new Date(hwAt).toLocaleString("es-ES")}{hwNote ? ` · ${hwNote}` : ""}</> : tx("Sin evento programado.")}
          </p>
        )}

        {isOwner ? (
          <div className="mt-5 flex gap-3">
            <Button variant="secondary" className="flex-1" onClick={() => setMetaOpen(false)}>{tx("Cerrar")}</Button>
            <Button className="flex-1" onClick={() => void saveMeta()}>{tx("Guardar")}</Button>
          </div>
        ) : (
          <Button className="mt-5 w-full" onClick={() => setMetaOpen(false)}>{tx("Cerrar")}</Button>
        )}
      </Modal>

      {/* Modal renombrar (owner) */}
      <Modal open={renaming} onClose={() => setRenaming(false)}>
        <h2 className="text-lg font-bold">{tx("Renombrar grupo")}</h2>
        <TextInput className="mt-4" value={newName} onChange={(e) => setNewName(e.target.value)} />
        <div className="mt-5 flex gap-3">
          <Button variant="secondary" className="flex-1" onClick={() => setRenaming(false)}>{tx("Cancelar")}</Button>
          <Button className="flex-1" onClick={() => void doRename()}>{tx("Guardar")}</Button>
        </div>
      </Modal>
    </div>
  );
}
