import { tx } from "../../lib/tx";
import { memo, useRef, useState } from "react";
import { AlertTriangle, Check, CheckCheck, Clock, Copy, CornerUpLeft, Pencil, RotateCw, SmilePlus, Trash2 } from "lucide-react";
import { Link } from "react-router";
import Avatar from "../ui/Avatar";
import type { Photo } from "../../types/db";
import VoicePlayer from "./VoicePlayer";
import { timeOf } from "../../lib/time";

export const QUICK_REACTIONS = ["❤️", "😂", "👍", "😮", "🙏", "🏠"];
const LONG_PRESS_MS = 450;
const EDIT_WINDOW_MS = 900_000; // 15 min, igual que la API

export interface BubbleMessage {
  id: string;
  sender_id: string;
  created_at: string;
  edited_at?: string | null;
  deleted_at?: string | null;
  content: string;
  reply?: { id: string; sender_id: string; content: string; has_image: boolean } | null;
  image_url?: string | null;
  audio_url?: string | null;
  audio_secs?: number | null;
  read?: boolean;
  reactions: { emoji: string; user_id: string }[];
  status?: "sending" | "failed";
  card?: { id: string; name: string; role?: string | null; photos: Pick<Photo, "storage_path" | "kind" | "is_avatar" | "position">[] } | null;
  risk?: "payment" | "external_link" | "off_platform" | null;
}

const RISK_TEXT: Record<NonNullable<BubbleMessage["risk"]>, string> = {
  payment: tx("Cuidado: nunca pagues fianza ni reserva antes de ver el piso y firmar un contrato."),
  external_link: tx("Este mensaje lleva un enlace externo. No introduzcas datos de pago ni contraseñas."),
  off_platform: tx("Desconfía si no puede enseñarte el piso en persona o por videollamada."),
};

const ROLE_LABEL: Record<string, string> = {
  room_provider: tx("Ofrece habitación"),
  room_seeker: tx("Busca habitación"),
  group_seeker: tx("Busca grupo"),
};

interface Props {
  m: BubbleMessage;
  mine: boolean;
  myId: string;
  /** Primer mensaje de una racha del mismo remitente (para el radio de las esquinas). */
  first: boolean;
  last: boolean;
  senderName?: string;
  replyName: (senderId: string) => string;
  onReply: (m: BubbleMessage) => void;
  onReact: (m: BubbleMessage, emoji: string) => void;
  onEdit?: (m: BubbleMessage) => void;
  onDelete?: (m: BubbleMessage) => void;
  onRetry?: (m: BubbleMessage) => void;
  onOpenImage: (url: string) => void;
  onJumpTo: (id: string) => void;
}

function Status({ m }: { m: BubbleMessage }) {
  if (m.status === "sending") return <Clock size={13} aria-label={tx("Enviando")} />;
  if (m.read) return <CheckCheck size={14} className="text-sky-300" aria-label={tx("Leído")} />;
  return <Check size={14} aria-label={tx("Enviado")} />;
}

function MessageBubble({ m, mine, myId, first, last, senderName, replyName, onReply, onReact, onEdit, onDelete, onRetry, onOpenImage, onJumpTo }: Props) {
  const [menu, setMenu] = useState(false);
  const press = useRef<number | null>(null);
  const deleted = Boolean(m.deleted_at);
  const canEdit = mine && !deleted && !m.image_url && !m.audio_url && Date.now() - new Date(m.created_at).getTime() < EDIT_WINDOW_MS;
  const grouped = Object.entries(
    m.reactions.reduce<Record<string, string[]>>((acc, r) => ({ ...acc, [r.emoji]: [...(acc[r.emoji] ?? []), r.user_id] }), {}),
  );

  const startPress = () => {
    press.current = window.setTimeout(() => setMenu(true), LONG_PRESS_MS);
  };
  const endPress = () => {
    if (press.current) window.clearTimeout(press.current);
  };

  // Racha de mensajes del mismo remitente: las esquinas interiores se aplanan.
  const side = mine ? { top: "rounded-tr-md", bottom: "rounded-br-md" } : { top: "rounded-tl-md", bottom: "rounded-bl-md" };
  const corners = `rounded-2xl ${first ? "" : side.top} ${last ? "" : side.bottom}`;
  const tone = mine ? "bg-brand-600 text-white" : "bg-surface text-fg border border-line";

  return (
    <div id={`msg-${m.id}`} className={`group flex ${mine ? "justify-end" : "justify-start"} ${last ? "mb-2" : "mb-0.5"}`}>
      <div className={`relative flex max-w-[82%] flex-col sm:max-w-[68%] ${mine ? "items-end" : "items-start"}`}>
        {senderName && first && !mine && <span className="mb-1 ml-3 text-xs font-semibold text-brand-600 dark:text-brand-300">{senderName}</span>}

        <div
          className={`relative px-3.5 py-2 shadow-sm ${corners} ${deleted ? "border border-dashed border-line bg-transparent text-subtle italic" : tone} ${m.status === "failed" ? "opacity-70" : ""}`}
          onTouchStart={startPress}
          onTouchEnd={endPress}
          onTouchMove={endPress}
          onContextMenu={(e) => {
            e.preventDefault();
            setMenu(true);
          }}
        >
          {m.reply && !deleted && (
            <button
              onClick={() => onJumpTo(m.reply?.id ?? "")}
              className={`mb-1.5 block w-full rounded-lg border-l-2 px-2.5 py-1.5 text-left text-xs ${mine ? "border-white/70 bg-white/15" : "border-brand-500 bg-surface-2"}`}
            >
              <span className="block font-semibold">{replyName(m.reply.sender_id)}</span>
              <span className="line-clamp-2 opacity-80">{m.reply.content || (m.reply.has_image ? tx("📷 Foto") : tx("Mensaje"))}</span>
            </button>
          )}

          {deleted && <span className="text-sm">{tx("Mensaje eliminado")}</span>}

          {!deleted && m.card && (
            <Link to={`/u/${m.card.id}`} className={`-mx-1 mb-1.5 flex items-center gap-3 rounded-xl p-2 ${mine ? "bg-white/15" : "bg-surface-2"}`}>
              <Avatar name={m.card.name} photos={m.card.photos} size="md" />
              <span className="min-w-0">
                <span className="block truncate text-sm font-semibold">{m.card.name}</span>
                <span className={`block text-xs ${mine ? "text-white/80" : "text-muted"}`}>{ROLE_LABEL[m.card.role ?? ""] ?? tx("Ver perfil")} {tx("· Ver perfil")}</span>
              </span>
            </Link>
          )}

          {!deleted && m.image_url && (
            <button onClick={() => onOpenImage(m.image_url ?? "")} className="-mx-1.5 -mt-0.5 mb-1 block overflow-hidden rounded-xl">
              <img src={m.image_url} alt={tx("Imagen enviada")} loading="lazy" className="max-h-72 w-full min-w-40 object-cover" />
            </button>
          )}
          {!deleted && m.audio_url && <VoicePlayer url={m.audio_url} secs={m.audio_secs} mine={mine} />}
          {!deleted && m.content && <p className="whitespace-pre-wrap break-words text-[15px] leading-relaxed">{m.content}</p>}

          <span className={`mt-0.5 flex items-center justify-end gap-1 text-[11px] ${mine && !deleted ? "text-white/75" : "text-subtle"}`}>
            {m.edited_at && !deleted && <span>editado</span>}
            {timeOf(m.created_at)}
            {mine && !deleted && <Status m={m} />}
          </span>

          {!deleted && m.status !== "sending" && (
            <div className={`absolute top-1/2 hidden -translate-y-1/2 items-center gap-0.5 group-hover:flex ${mine ? "right-full mr-1.5" : "left-full ml-1.5"}`}>
              <IconBtn label={tx("Reaccionar")} onClick={() => setMenu(true)}><SmilePlus size={16} /></IconBtn>
              <IconBtn label={tx("Responder")} onClick={() => onReply(m)}><CornerUpLeft size={16} /></IconBtn>
            </div>
          )}
        </div>

        {grouped.length > 0 && (
          <div className={`-mt-1.5 flex gap-1 ${mine ? "mr-2" : "ml-2"}`}>
            {grouped.map(([emoji, users]) => (
              <button
                key={emoji}
                onClick={() => onReact(m, emoji)}
                className={`flex items-center gap-1 rounded-full border px-1.5 py-0.5 text-xs shadow-sm ${users.includes(myId) ? "border-brand-300 bg-brand-50 dark:border-brand-500/50 dark:bg-brand-500/15" : "border-line bg-surface"}`}
              >
                {emoji}{users.length > 1 && <span className="font-medium text-muted">{users.length}</span>}
              </button>
            ))}
          </div>
        )}

        {!mine && !deleted && m.risk && (
          <p role="alert" className="mt-1 flex max-w-full items-start gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-200">
            <AlertTriangle size={14} className="mt-px shrink-0" /> {RISK_TEXT[m.risk]}
          </p>
        )}

        {m.status === "failed" && (
          <button onClick={() => onRetry?.(m)} className="mt-1 flex items-center gap-1 text-xs font-medium text-red-600">
            <RotateCw size={12} /> {tx("No enviado · Reintentar")}
          </button>
        )}

        {menu && (
          <>
            <div className="fixed inset-0 z-30" onClick={() => setMenu(false)} />
            <div className={`absolute bottom-full z-40 mb-2 w-56 overflow-hidden rounded-2xl border border-line bg-surface shadow-[var(--shadow-pop)] ${mine ? "right-0" : "left-0"}`}>
              <div className="flex justify-between border-b border-line px-2 py-2">
                {QUICK_REACTIONS.map((e) => (
                  <button key={e} onClick={() => { onReact(m, e); setMenu(false); }} className="grid h-8 w-8 place-items-center rounded-full text-lg transition hover:scale-125 hover:bg-surface-2">
                    {e}
                  </button>
                ))}
              </div>
              <MenuItem icon={<CornerUpLeft size={16} />} label={tx("Responder")} onClick={() => { onReply(m); setMenu(false); }} />
              {m.content && <MenuItem icon={<Copy size={16} />} label={tx("Copiar")} onClick={() => { void navigator.clipboard?.writeText(m.content); setMenu(false); }} />}
              {canEdit && onEdit && <MenuItem icon={<Pencil size={16} />} label={tx("Editar")} onClick={() => { onEdit(m); setMenu(false); }} />}
              {mine && onDelete && <MenuItem icon={<Trash2 size={16} />} label={tx("Eliminar")} danger onClick={() => { onDelete(m); setMenu(false); }} />}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function IconBtn({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button onClick={onClick} aria-label={label} title={label} className="grid h-8 w-8 place-items-center rounded-full text-subtle transition hover:bg-surface-2 hover:text-fg">
      {children}
    </button>
  );
}

function MenuItem({ icon, label, onClick, danger }: { icon: React.ReactNode; label: string; onClick: () => void; danger?: boolean }) {
  return (
    <button onClick={onClick} className={`flex w-full items-center gap-3 px-4 py-2.5 text-sm transition hover:bg-surface-2 ${danger ? "text-red-600" : "text-fg"}`}>
      {icon} {label}
    </button>
  );
}

export default memo(MessageBubble);
