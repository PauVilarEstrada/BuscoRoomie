import { useEffect, useRef, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { ArrowLeft, Send, ImagePlus, UserPlus, Users, Copy, Check, LogOut, Pencil, UserMinus, ScrollText, PartyPopper } from "lucide-react";
import Modal from "../../components/ui/Modal";
import Button from "../../components/ui/Button";
import { inputClass, TextInput } from "../../components/ui/forms";
import {
  getGroupInfo, getGroupMembers, getGroupMessages, sendGroupMessage, sendGroupImage, subscribeToGroup,
  createInviteLink, leaveGroup, renameGroup, removeMember, markGroupRead, updateGroupMeta, setGroupLooking, groupImageUrl,
  type GroupMember, type GroupMessage,
} from "../../services/groupService";
import { Toggle } from "../../components/ui/forms";
import { avatarUrl } from "../../lib/avatar";
import { closeChannel } from "../../lib/realtime";
import { useProfileStore } from "../../stores/profileStore";
import { useNavigate } from "react-router-dom";

export default function GroupChat() {
  const { groupId } = useParams<{ groupId: string }>();
  const navigate = useNavigate();
  const me = useProfileStore((s) => s.profile);
  const [members, setMembers] = useState<GroupMember[]>([]);
  const [messages, setMessages] = useState<GroupMessage[]>([]);
  const [name, setName] = useState("Grupo");
  const [ownerId, setOwnerId] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteUrl, setInviteUrl] = useState("");
  const [copied, setCopied] = useState(false);
  const [sendingImg, setSendingImg] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const [newName, setNewName] = useState("");
  const [metaOpen, setMetaOpen] = useState(false);
  const [rules, setRules] = useState("");
  const [hwAt, setHwAt] = useState("");
  const [hwNote, setHwNote] = useState("");
  const [looking, setLooking] = useState(true);
  const [zone, setZone] = useState("");
  const [budget, setBudget] = useState<number | "">("");
  const bottomRef = useRef<HTMLDivElement>(null);
  const imgRef = useRef<HTMLInputElement>(null);

  const isOwner = !!me && me.id === ownerId;

  useEffect(() => {
    if (!groupId) return;
    getGroupInfo(groupId).then((g) => {
      if (g) {
        setName(g.name); setOwnerId(g.owner_id); setNewName(g.name);
        setRules(g.house_rules ?? ""); setHwNote(g.housewarming_note ?? "");
        setHwAt(g.housewarming_at ? g.housewarming_at.slice(0, 16) : "");
        setLooking(g.looking ?? true); setZone(g.zone ?? ""); setBudget(g.budget_pp ?? "");
      }
    });
    getGroupMembers(groupId).then(setMembers);
    getGroupMessages(groupId).then(setMessages);
    void markGroupRead(groupId);
    const ch = subscribeToGroup(groupId, (m) => {
      setMessages((prev) => (prev.some((x) => x.id === m.id) ? prev : [...prev, m]));
      void markGroupRead(groupId);
    });
    return () => closeChannel(ch);
  }, [groupId]);

  async function doRename() {
    if (!groupId || !newName.trim()) return;
    await renameGroup(groupId, newName.trim()).catch(() => {});
    setName(newName.trim());
    setRenaming(false);
  }

  async function expel(userId: string) {
    if (!groupId) return;
    await removeMember(groupId, userId).catch(() => {});
    setMembers((ms) => ms.filter((m) => m.id !== userId));
  }

  async function saveMeta() {
    if (!groupId) return;
    await updateGroupMeta(groupId, rules, hwAt ? new Date(hwAt).toISOString() : null, hwNote).catch(() => {});
    await setGroupLooking(groupId, looking, zone, budget === "" ? null : budget).catch(() => {});
    setMetaOpen(false);
  }

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages]);

  const nameOf = (id: string) => members.find((m) => m.id === id)?.name ?? "Alguien";

  async function send() {
    const content = draft.trim();
    if (!content || !groupId || !me) return;
    setDraft("");
    try { await sendGroupMessage(groupId, me.id, content); }
    catch { setDraft(content); }
  }

  async function sendImg(file?: File) {
    if (!file || !groupId || !me) return;
    setSendingImg(true);
    try { await sendGroupImage(groupId, me.id, file); } finally { setSendingImg(false); }
  }

  async function openInvite() {
    setInviteOpen(true);
    if (!inviteUrl && groupId) {
      try { setInviteUrl(await createInviteLink(groupId)); } catch { /* */ }
    }
  }

  async function copy() {
    await navigator.clipboard.writeText(inviteUrl).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  async function exit() {
    if (!groupId) return;
    await leaveGroup(groupId);
    navigate("/app/messages");
  }

  return (
    <div className="flex h-[calc(100dvh-160px)] flex-col md:h-[calc(100dvh-64px)]">
      {/* Cabecera */}
      <div className="flex items-center gap-3 border-b border-zinc-200 pb-3 dark:border-zinc-800">
        <Link to="/app/messages" className="text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100">
          <ArrowLeft size={20} />
        </Link>
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-brand-50 text-brand-500 dark:bg-brand-500/10">
          <Users size={18} />
        </span>
        <button onClick={() => isOwner && setRenaming(true)} className="min-w-0 flex-1 text-left">
          <p className="flex items-center gap-1.5 truncate font-semibold">
            {name} {isOwner && <Pencil size={13} className="text-zinc-400" />}
          </p>
          <p className="truncate text-xs text-zinc-400">
            {members.map((m) => m.name).join(", ") || `${members.length} miembros`}
          </p>
        </button>
        <button onClick={() => setMetaOpen(true)} aria-label="Reglas y housewarming"
          className="grid h-9 w-9 place-items-center rounded-full text-zinc-500 transition hover:bg-zinc-100 dark:hover:bg-zinc-800">
          <ScrollText size={18} />
        </button>
        <button onClick={openInvite} aria-label="Invitar"
          className="grid h-9 w-9 place-items-center rounded-full text-brand-500 transition hover:bg-brand-50 dark:hover:bg-brand-500/10">
          <UserPlus size={19} />
        </button>
        <button onClick={exit} aria-label="Salir del grupo"
          className="grid h-9 w-9 place-items-center rounded-full text-zinc-400 transition hover:bg-red-50 hover:text-red-500 dark:hover:bg-red-500/10">
          <LogOut size={18} />
        </button>
      </div>

      {/* Mensajes */}
      <div className="flex-1 space-y-2 overflow-y-auto py-4">
        {messages.map((m) => {
          const mine = m.sender_id === me?.id;
          return (
            <div key={m.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
              <div className={`max-w-[75%] overflow-hidden rounded-2xl text-sm ${m.image_path ? "p-1" : "px-4 py-2"} ${
                mine ? "rounded-br-md bg-brand-500 text-white" : "rounded-bl-md bg-zinc-100 dark:bg-zinc-800"
              }`}>
                {!mine && <span className="mb-0.5 block px-1 text-[11px] font-bold text-brand-500">{nameOf(m.sender_id)}</span>}
                {m.image_path && (
                  <a href={groupImageUrl(m.image_path)} target="_blank" rel="noreferrer">
                    <img src={groupImageUrl(m.image_path)} alt="" className="max-h-64 rounded-xl object-cover" />
                  </a>
                )}
                {m.content && <span className={m.image_path ? "block px-3 py-1" : ""}>{m.content}</span>}
                <span className={`block text-right text-[10px] ${m.image_path ? "px-2 pb-1" : "mt-0.5"} ${mine ? "text-white/70" : "text-zinc-400"}`}>
                  {new Date(m.created_at).toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" })}
                </span>
              </div>
            </div>
          );
        })}
        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <div className="flex gap-2 border-t border-zinc-200 pt-3 dark:border-zinc-800">
        <button onClick={() => imgRef.current?.click()} disabled={sendingImg} aria-label="Enviar imagen"
          className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-zinc-200 text-zinc-500 transition hover:text-brand-500 disabled:opacity-50 dark:border-zinc-700">
          {sendingImg ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-brand-500 border-t-transparent" /> : <ImagePlus size={18} />}
        </button>
        <input ref={imgRef} type="file" accept="image/*" hidden
          onChange={(e) => { void sendImg(e.target.files?.[0]); e.target.value = ""; }} />
        <input value={draft} onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && send()} placeholder="Mensaje al grupo…" className={inputClass} />
        <button onClick={send} disabled={!draft.trim()} aria-label="Enviar"
          className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-brand-500 text-white transition hover:bg-brand-600 disabled:opacity-50">
          <Send size={18} />
        </button>
      </div>

      {/* Modal de invitación */}
      <Modal open={inviteOpen} onClose={() => setInviteOpen(false)}>
        <h2 className="text-lg font-bold">Invitar al grupo</h2>
        <p className="mt-2 text-sm text-zinc-500 dark:text-zinc-400">
          Comparte este enlace. Quien lo abra podrá unirse al grupo (caduca en 7 días).
        </p>
        <div className="mt-4 flex gap-2">
          <input readOnly value={inviteUrl || "Generando…"} className={inputClass} onFocus={(e) => e.target.select()} />
          <button onClick={copy} disabled={!inviteUrl} aria-label="Copiar"
            className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-brand-500 text-white transition hover:bg-brand-600 disabled:opacity-50">
            {copied ? <Check size={18} /> : <Copy size={18} />}
          </button>
        </div>
        {/* Miembros actuales */}
        <div className="mt-5">
          <p className="mb-2 text-xs font-bold uppercase tracking-wider text-zinc-400">
            {members.length} miembro{members.length !== 1 ? "s" : ""}
          </p>
          <div className="flex flex-wrap gap-2">
            {members.map((m) => {
              const url = avatarUrl(m.photos);
              return (
                <span key={m.id} className="inline-flex items-center gap-1.5 rounded-full bg-zinc-100 py-1 pr-2 pl-1 text-sm dark:bg-zinc-800">
                  {url
                    ? <img src={url} alt="" className="h-6 w-6 rounded-full object-cover" />
                    : <span className="grid h-6 w-6 place-items-center rounded-full bg-brand-100 text-xs font-bold text-brand-600">{m.name[0]}</span>}
                  {m.name}
                  {isOwner && m.id !== me?.id && (
                    <button onClick={() => expel(m.id)} aria-label={`Expulsar a ${m.name}`}
                      className="ml-0.5 text-zinc-400 hover:text-red-500"><UserMinus size={14} /></button>
                  )}
                </span>
              );
            })}
          </div>
        </div>
        <Button className="mt-5 w-full" onClick={() => setInviteOpen(false)}>Listo</Button>
      </Modal>

      {/* Modal reglas de la casa + housewarming */}
      <Modal open={metaOpen} onClose={() => setMetaOpen(false)}>
        {isOwner && (
          <div className="mb-4 rounded-xl border border-zinc-200 p-3 dark:border-zinc-700">
            <Toggle label="Grupo abierto (aparece en 'Grupos abiertos')" checked={looking} onChange={setLooking} />
            {looking && (
              <div className="mt-2 grid grid-cols-2 gap-2">
                <TextInput placeholder="Zona objetivo" value={zone} onChange={(e) => setZone(e.target.value)} />
                <TextInput type="number" placeholder="€/persona" value={budget} onChange={(e) => setBudget(e.target.value === "" ? "" : Number(e.target.value))} />
              </div>
            )}
          </div>
        )}
        <h2 className="flex items-center gap-2 text-lg font-bold"><ScrollText size={18} /> Reglas de la casa</h2>
        {isOwner ? (
          <textarea rows={4} value={rules} onChange={(e) => setRules(e.target.value)}
            placeholder="Ej. limpieza por turnos, invitados avisando, silencio a partir de las 23h…"
            className={`${inputClass} mt-3`} />
        ) : (
          <p className="mt-3 whitespace-pre-wrap text-sm text-zinc-600 dark:text-zinc-400">{rules || "El grupo aún no ha definido las reglas."}</p>
        )}

        <h2 className="mt-5 flex items-center gap-2 text-lg font-bold"><PartyPopper size={18} /> Housewarming</h2>
        {isOwner ? (
          <div className="mt-3 flex flex-col gap-2">
            <input type="datetime-local" value={hwAt} onChange={(e) => setHwAt(e.target.value)} className={inputClass} />
            <TextInput value={hwNote} onChange={(e) => setHwNote(e.target.value)} placeholder="Nota (ej. ¡fiesta de bienvenida en el piso!)" />
          </div>
        ) : (
          <p className="mt-3 text-sm text-zinc-600 dark:text-zinc-400">
            {hwAt ? <>📅 {new Date(hwAt).toLocaleString("es-ES")}{hwNote ? ` · ${hwNote}` : ""}</> : "Sin evento programado."}
          </p>
        )}

        {isOwner ? (
          <div className="mt-5 flex gap-3">
            <Button variant="secondary" className="flex-1" onClick={() => setMetaOpen(false)}>Cerrar</Button>
            <Button className="flex-1" onClick={saveMeta}>Guardar</Button>
          </div>
        ) : (
          <Button className="mt-5 w-full" onClick={() => setMetaOpen(false)}>Cerrar</Button>
        )}
      </Modal>

      {/* Modal renombrar (owner) */}
      <Modal open={renaming} onClose={() => setRenaming(false)}>
        <h2 className="text-lg font-bold">Renombrar grupo</h2>
        <TextInput className="mt-4" value={newName} onChange={(e) => setNewName(e.target.value)} />
        <div className="mt-5 flex gap-3">
          <Button variant="secondary" className="flex-1" onClick={() => setRenaming(false)}>Cancelar</Button>
          <Button className="flex-1" onClick={doRename}>Guardar</Button>
        </div>
      </Modal>
    </div>
  );
}
