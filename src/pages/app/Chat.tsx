import { tx } from "../../lib/tx";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useOutletContext, useParams, useSearchParams } from "react-router";
import { ApiError } from "../../lib/api";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowDown, ArrowLeft, CalendarCheck, CalendarDays, CalendarPlus, Flag, FileSignature, MoreVertical, ShieldBan, UserRound, Video, X } from "lucide-react";
import VideoCall from "../../components/chat/VideoCall";
import ReportModal from "../../components/match/ReportModal";
import Composer, { type ComposerContext } from "../../components/chat/Composer";
import ImageEditor from "../../components/chat/ImageEditor";
import MessageBubble, { type BubbleMessage } from "../../components/chat/MessageBubble";
import Avatar from "../../components/ui/Avatar";
import Button, { ButtonLink } from "../../components/ui/Button";
import Modal from "../../components/ui/Modal";
import { Field, Select, TextInput, inputClass } from "../../components/ui/forms";
import { BLOCK_REASON_KEYS, blockReasonLabel } from "../../lib/labels";
import { presenceLabel, presenceOf } from "../../lib/presence";
import { dayLabel, isSameDay } from "../../lib/time";
import {
  blockUser, deleteMessage, editMessage, getConversation, getMessages, markConversationRead, sendAudioMessage,
  sendImageMessage, sendMessage, subscribeToConversation, subscribeTyping, toggleReaction,
  type ChatMessage, type ConversationDetail,
} from "../../services/chatService";
import { getVisits, proposeVisit, respondVisit, type Visit } from "../../services/visitService";
import { useProfileStore } from "../../stores/profileStore";
import type { BlockReason } from "../../types/db";

const TYPING_VISIBLE_MS = 3500;
const LOAD_OLDER_THRESHOLD_PX = 120;
const NEAR_BOTTOM_PX = 160;
const HIGHLIGHT_MS = 1400;
const PREVIEW_CHARS = 80;
const JUMP_BUTTON_FACTOR = 2;
const TYPING_DOTS = Array.from({ length: 3 }, (_, i) => i); // eslint-disable-line ts-patterns/no-magic-numbers -- tres puntos de "escribiendo"
const TYPING_DOT_DELAY_S = 0.15;
const TYPING_ENTER_Y = 6;

let tempSeq = 0;
const tempId = () => `tmp-${Date.now()}-${(tempSeq += 1)}`;

/** Mezcla la página más reciente con lo ya cargado (mensajes antiguos y envíos pendientes). */
function mergeLatest(current: ChatMessage[], latest: ChatMessage[]): ChatMessage[] {
  const oldest = latest[0]?.created_at;
  const older = oldest ? current.filter((m) => !m.status && m.created_at < oldest && !latest.some((l) => l.id === m.id)) : [];
  const pending = current.filter((m) => m.status);
  return [...older, ...latest, ...pending];
}

export default function Chat() {
  const { matchId = "" } = useParams<{ matchId: string }>();
  const navigate = useNavigate();
  const outlet = useOutletContext<{ refreshInbox?: () => void } | undefined>();
  const profile = useProfileStore((s) => s.profile);
  const myId = profile?.id ?? "";

  const [conv, setConv] = useState<ConversationDetail | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [context, setContext] = useState<ComposerContext | null>(null);
  const [typing, setTyping] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [lightbox, setLightbox] = useState<string | null>(null);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [caption, setCaption] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const [blockOpen, setBlockOpen] = useState(false);
  const [blockReason, setBlockReason] = useState<BlockReason>("spam");
  const [blockDetails, setBlockDetails] = useState("");
  const [visitOpen, setVisitOpen] = useState(false);
  const [visitWhen, setVisitWhen] = useState("");
  const [visitNote, setVisitNote] = useState("");
  const [visits, setVisits] = useState<Visit[]>([]);
  const [busy, setBusy] = useState(false);
  const [params, setParams] = useSearchParams();
  const [callRole, setCallRole] = useState<"caller" | "callee" | null>(params.get("call") === "answer" ? "callee" : null);
  const [reportOpen, setReportOpen] = useState(false);

  // Al llegar desde "Contestar", se limpia el parámetro para no reabrir la llamada al recargar.
  useEffect(() => {
    if (params.get("call")) setParams({}, { replace: true });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const [showJump, setShowJump] = useState(false);

  const scroller = useRef<HTMLDivElement>(null);
  const stickToBottom = useRef(true);
  const restoreFrom = useRef<number | null>(null);
  const typingTimer = useRef<number | null>(null);
  const typingChannel = useRef<{ sendTyping: () => void; leave: () => void } | null>(null);

  const refresh = useCallback(async () => {
    const page = await getMessages(matchId).catch(() => null);
    if (!page) return;
    setMessages((cur) => mergeLatest(cur, page.messages));
    void markConversationRead(matchId);
  }, [matchId]);

  // Carga inicial
  useEffect(() => {
    setMessages([]);
    setConv(null);
    setNotFound(false);
    setContext(null);
    stickToBottom.current = true;
    void (async () => {
      const [c, page, v] = await Promise.all([getConversation(matchId), getMessages(matchId).catch(() => null), getVisits(matchId).catch(() => [])]);
      if (!c || !page) {
        setNotFound(true);
        return;
      }
      setConv(c);
      setMessages(page.messages);
      setHasMore(page.hasMore);
      setVisits(v);
      await markConversationRead(matchId);
      outlet?.refreshInbox?.();
    })();
  }, [matchId]); // eslint-disable-line react-hooks/exhaustive-deps

  // Tiempo real: mensajes nuevos, ediciones, reacciones y lecturas
  useEffect(() => subscribeToConversation(matchId, () => void refresh()), [matchId, refresh]);

  // "Escribiendo…"
  useEffect(() => {
    if (!conv?.signal_key || !myId) return;
    const ch = subscribeTyping(conv.signal_key, myId, () => {
      setTyping(true);
      if (typingTimer.current) window.clearTimeout(typingTimer.current);
      typingTimer.current = window.setTimeout(() => setTyping(false), TYPING_VISIBLE_MS);
    });
    typingChannel.current = ch;
    return () => ch.leave();
  }, [conv?.signal_key, myId]);

  // Scroll: abajo al llegar mensajes (si ya estabas abajo) y mantener posición al cargar antiguos
  useLayoutEffect(() => {
    const el = scroller.current;
    if (!el) return;
    if (restoreFrom.current !== null) {
      el.scrollTop = el.scrollHeight - restoreFrom.current;
      restoreFrom.current = null;
      return;
    }
    if (stickToBottom.current) el.scrollTop = el.scrollHeight;
  }, [messages, typing]);

  const loadOlder = useCallback(async () => {
    const first = messages.find((m) => !m.status);
    if (!hasMore || loadingOlder || !first) return;
    setLoadingOlder(true);
    try {
      const page = await getMessages(matchId, first.created_at);
      restoreFrom.current = (scroller.current?.scrollHeight ?? 0) - (scroller.current?.scrollTop ?? 0);
      setMessages((cur) => [...page.messages, ...cur]);
      setHasMore(page.hasMore);
    } finally {
      setLoadingOlder(false);
    }
  }, [hasMore, loadingOlder, matchId, messages]);

  const onScroll = () => {
    const el = scroller.current;
    if (!el) return;
    const fromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    stickToBottom.current = fromBottom < NEAR_BOTTOM_PX;
    setShowJump(fromBottom > NEAR_BOTTOM_PX * JUMP_BUTTON_FACTOR);
    if (el.scrollTop < LOAD_OLDER_THRESHOLD_PX) void loadOlder();
  };

  const scrollToBottom = () => {
    stickToBottom.current = true;
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight, behavior: "smooth" });
  };

  // ---------- Envío ----------
  const sendText = useCallback(async (text: string, replyTo: string | null, retryId?: string) => {
    if (context?.kind === "edit") {
      const id = context.id;
      setContext(null);
      setMessages((cur) => cur.map((m) => (m.id === id ? { ...m, content: text, edited_at: new Date().toISOString() } : m)));
      try {
        await editMessage(id, text);
      } catch {
        await refresh();
      }
      return;
    }
    const id = retryId ?? tempId();
    const reply = replyTo ? messages.find((m) => m.id === replyTo) : null;
    const optimistic: ChatMessage = {
      id, sender_id: myId, created_at: new Date().toISOString(), content: text, reactions: [], status: "sending",
      reply_to: replyTo, reply: reply ? { id: reply.id, sender_id: reply.sender_id, content: reply.content, has_image: Boolean(reply.image_url) } : null,
    };
    stickToBottom.current = true;
    setContext(null);
    setMessages((cur) => (retryId ? cur.map((m) => (m.id === retryId ? optimistic : m)) : [...cur, optimistic]));
    try {
      const saved = await sendMessage(matchId, text, replyTo);
      setMessages((cur) => cur.map((m) => (m.id === id ? { ...saved, reply: optimistic.reply } : m)));
      outlet?.refreshInbox?.();
      setNotice(null);
    } catch (err) {
      setMessages((cur) => cur.map((m) => (m.id === id ? { ...m, status: "failed" } : m)));
      if (err instanceof ApiError && (err.code === "verify_email_to_continue" || err.code === "rate_limited")) setNotice(err.message);
    }
  }, [context, matchId, messages, myId, outlet, refresh]);

  async function sendImage(file: File, text: string) {
    setImageFile(null);
    setCaption("");
    setBusy(true);
    try {
      const saved = await sendImageMessage(matchId, file, text, context?.kind === "reply" ? context.id : null);
      setContext(null);
      stickToBottom.current = true;
      setMessages((cur) => [...cur, saved]);
    } finally {
      setBusy(false);
    }
  }

  async function sendVoice(blob: Blob, secs: number) {
    setBusy(true);
    try {
      const saved = await sendAudioMessage(matchId, blob, secs);
      stickToBottom.current = true;
      setMessages((cur) => [...cur, saved]);
    } finally {
      setBusy(false);
    }
  }

  const react = useCallback((m: BubbleMessage, emoji: string) => {
    setMessages((cur) => cur.map((x) => {
      if (x.id !== m.id) return x;
      const has = x.reactions.some((r) => r.emoji === emoji && r.user_id === myId);
      return { ...x, reactions: has ? x.reactions.filter((r) => !(r.emoji === emoji && r.user_id === myId)) : [...x.reactions, { emoji, user_id: myId }] };
    }));
    void (async () => {
      try {
        await toggleReaction(m.id, emoji);
      } catch {
        await refresh();
      }
    })();
  }, [myId, refresh]);

  const otherName = conv?.other.name ?? "";
  const nameOf = useCallback((id: string) => (id === myId ? tx("Tú") : otherName), [myId, otherName]);

  const reply = useCallback((m: BubbleMessage) => {
    setContext({ kind: "reply", id: m.id, label: tx("Respondiendo a {{v0}}", { v0: nameOf(m.sender_id) }), preview: m.content.slice(0, PREVIEW_CHARS) || tx("📷 Foto") });
  }, [nameOf]);

  const edit = useCallback((m: BubbleMessage) => {
    setContext({ kind: "edit", id: m.id, label: tx("Editando mensaje"), preview: m.content.slice(0, PREVIEW_CHARS) });
  }, []);

  const remove = useCallback((m: BubbleMessage) => {
    if (!window.confirm(tx("¿Eliminar este mensaje para todos?"))) return;
    setMessages((cur) => cur.map((x) => (x.id === m.id ? { ...x, deleted_at: new Date().toISOString(), content: "" } : x)));
    void (async () => {
      try {
        await deleteMessage(m.id);
      } catch {
        await refresh();
      }
    })();
  }, [refresh]);

  const retry = useCallback((m: BubbleMessage) => void sendText(m.content, null, m.id), [sendText]);

  const jumpTo = useCallback((id: string) => {
    const el = document.getElementById(`msg-${id}`);
    if (!el) return;
    el.scrollIntoView({ behavior: "smooth", block: "center" });
    el.classList.add("animate-pulse");
    window.setTimeout(() => el.classList.remove("animate-pulse"), HIGHLIGHT_MS);
  }, []);

  async function confirmBlock() {
    if (!conv) return;
    setBusy(true);
    try {
      await blockUser(conv.other.id, blockReason, blockDetails);
      setBlockOpen(false);
      outlet?.refreshInbox?.();
      navigate("/app/messages", { replace: true });
    } finally {
      setBusy(false);
    }
  }

  async function scheduleVisit() {
    if (!visitWhen) return;
    setBusy(true);
    try {
      await proposeVisit(matchId, visitWhen, visitNote);
      setVisitOpen(false);
      setVisitWhen("");
      setVisitNote("");
      setVisits(await getVisits(matchId));
    } finally {
      setBusy(false);
    }
  }

  async function answerVisit(v: Visit, status: "accepted" | "declined") {
    await respondVisit(v.id, status);
    setVisits(await getVisits(matchId));
  }

  const pendingVisit = useMemo(() => visits.find((v) => v.status !== "declined" && new Date(v.scheduled_at) > new Date()), [visits]);

  if (notFound) {
    return (
      <div className="m-auto p-8 text-center">
        <p className="font-semibold">{tx("No hemos encontrado esta conversación")}</p>
        <ButtonLink to="/app/messages" variant="secondary" className="mt-4">{tx("Volver a mensajes")}</ButtonLink>
      </div>
    );
  }

  const presence = conv ? presenceLabel(presenceOf(conv.other.last_active_at)) : null;

  return (
    <div className="relative flex h-full min-h-0 flex-1 flex-col">
      {/* Cabecera */}
      <header className="z-10 flex items-center gap-3 border-b border-line bg-surface/90 px-2 py-2 backdrop-blur-xl sm:px-4">
        <button onClick={() => navigate("/app/messages")} aria-label={tx("Volver")} className="grid h-10 w-10 place-items-center rounded-full text-muted hover:bg-surface-2 md:hidden">
          <ArrowLeft size={20} />
        </button>
        {conv ? (
          <Link to={`/u/${conv.other.id}`} className="flex min-w-0 flex-1 items-center gap-3">
            <Avatar name={conv.other.name} photos={conv.other.photos} lastActiveAt={conv.other.last_active_at} />
            <span className="min-w-0">
              <span className="block truncate font-semibold leading-tight">{conv.other.name}</span>
              <span className="block truncate text-xs text-muted">
                {typing ? <span className="font-medium text-brand-600 dark:text-brand-300">escribiendo…</span> : presence ?? (conv.source === "swipe" ? tx("Match de RoomMatch") : tx("Chat directo"))}
              </span>
            </span>
          </Link>
        ) : (
          <span className="flex flex-1 animate-pulse items-center gap-3"><span className="h-11 w-11 rounded-full bg-surface-2" /><span className="h-3 w-32 rounded bg-surface-2" /></span>
        )}
        <button onClick={() => setCallRole("caller")} disabled={!conv} aria-label={tx("Videollamada")} title={tx("Videollamada (visita virtual)")} className="grid h-10 w-10 place-items-center rounded-full text-muted hover:bg-surface-2 hover:text-fg">
          <Video size={20} />
        </button>
        <button onClick={() => setVisitOpen(true)} aria-label={tx("Proponer visita")} title={tx("Proponer visita")} className="grid h-10 w-10 place-items-center rounded-full text-muted hover:bg-surface-2 hover:text-fg">
          <CalendarPlus size={20} />
        </button>
        <div className="relative">
          <button onClick={() => setMenuOpen((v) => !v)} aria-label={tx("Más opciones")} aria-expanded={menuOpen} className="grid h-10 w-10 place-items-center rounded-full text-muted hover:bg-surface-2 hover:text-fg">
            <MoreVertical size={20} />
          </button>
          {menuOpen && (
            <>
              <div className="fixed inset-0 z-20" onClick={() => setMenuOpen(false)} />
              <div className="absolute right-0 top-full z-30 mt-1 w-56 overflow-hidden rounded-2xl border border-line bg-surface py-1 shadow-[var(--shadow-pop)]">
                {conv && (
                  <Link to={`/u/${conv.other.id}`} className="flex items-center gap-3 px-4 py-2.5 text-sm hover:bg-surface-2"><UserRound size={16} /> {tx("Ver perfil")}</Link>
                )}
                <Link to="/app/visits" className="flex items-center gap-3 px-4 py-2.5 text-sm hover:bg-surface-2"><CalendarDays size={16} /> {tx("Mis visitas")}</Link>
                <Link to={`/app/contract?match=${matchId}`} className="flex items-center gap-3 px-4 py-2.5 text-sm hover:bg-surface-2"><FileSignature size={16} /> {tx("Contrato y entrada")}</Link>
                {conv && (
                  <button onClick={() => { setMenuOpen(false); setReportOpen(true); }} className="flex w-full items-center gap-3 px-4 py-2.5 text-sm hover:bg-surface-2">
                    <Flag size={16} /> {tx("Denunciar")}
                  </button>
                )}
                <button onClick={() => { setMenuOpen(false); setBlockOpen(true); }} className="flex w-full items-center gap-3 px-4 py-2.5 text-sm text-red-600 hover:bg-surface-2">
                  <ShieldBan size={16} /> {tx("Bloquear y denunciar")}
                </button>
              </div>
            </>
          )}
        </div>
      </header>

      {pendingVisit && (
        <div className="flex items-center gap-3 border-b border-line bg-brand-50 px-4 py-2.5 text-sm dark:bg-brand-500/10">
          <CalendarCheck size={18} className="shrink-0 text-brand-600 dark:text-brand-300" />
          <span className="flex-1">
            {tx("Visita")}{" "}{pendingVisit.status === "accepted" ? "confirmada" : "propuesta"} el{" "}
            <b>{new Date(pendingVisit.scheduled_at).toLocaleString(undefined, { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</b>
          </span>
          {pendingVisit.status === "pending" && pendingVisit.proposer_id !== myId && (
            <span className="flex gap-1.5">
              <Button size="sm" onClick={() => void answerVisit(pendingVisit, "accepted")}>{tx("Aceptar")}</Button>
              <Button size="sm" variant="ghost" onClick={() => void answerVisit(pendingVisit, "declined")}>{tx("Rechazar")}</Button>
            </span>
          )}
        </div>
      )}

      {/* Mensajes */}
      <div ref={scroller} onScroll={onScroll} className="flex-1 overflow-y-auto px-3 py-4 sm:px-6" role="log" aria-live="polite" aria-label={tx("Mensajes")}>
        {loadingOlder && <p className="py-2 text-center text-xs text-subtle">{tx("Cargando mensajes anteriores…")}</p>}
        {!hasMore && conv && (
          <div className="mx-auto mb-6 mt-2 max-w-xs text-center">
            <Avatar name={conv.other.name} photos={conv.other.photos} size="xl" className="mx-auto" />
            <p className="mt-3 font-semibold">{conv.other.name}</p>
            <p className="mt-1 text-xs text-muted">
              {conv.source === "swipe" ? tx("Os habéis dado like mutuamente.") : tx("Conversación iniciada desde Explorar.")} {tx("Sé amable y no compartas datos bancarios.")}
            </p>
          </div>
        )}
        {messages.map((m, i) => {
          const prev = messages[i - 1];
          const next = messages[i + 1];
          const newDay = !prev || !isSameDay(prev.created_at, m.created_at);
          const first = newDay || prev?.sender_id !== m.sender_id;
          const last = !next || next.sender_id !== m.sender_id || !isSameDay(next.created_at, m.created_at);
          return (
            <div key={m.id}>
              {newDay && (
                <div className="sticky top-0 z-[1] my-3 flex justify-center">
                  <span className="rounded-full border border-line bg-surface/90 px-3 py-1 text-xs font-medium capitalize text-muted backdrop-blur">{dayLabel(m.created_at)}</span>
                </div>
              )}
              <MessageBubble
                m={m}
                mine={m.sender_id === myId}
                myId={myId}
                first={first}
                last={last}
                replyName={nameOf}
                onReply={reply}
                onReact={react}
                onEdit={edit}
                onDelete={remove}
                onRetry={retry}
                onOpenImage={setLightbox}
                onJumpTo={jumpTo}
              />
            </div>
          );
        })}
        <AnimatePresence>
          {typing && (
            <motion.div initial={{ opacity: 0, y: TYPING_ENTER_Y }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="flex">
              <span className="flex gap-1 rounded-2xl rounded-bl-md border border-line bg-surface px-4 py-3">
                {TYPING_DOTS.map((d) => <span key={d} className="h-2 w-2 animate-bounce rounded-full bg-subtle" style={{ animationDelay: `${d * TYPING_DOT_DELAY_S}s` }} />)}
              </span>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {showJump && (
        <button onClick={scrollToBottom} aria-label={tx("Ir al último mensaje")} className="absolute bottom-24 right-5 grid h-11 w-11 place-items-center rounded-full border border-line bg-surface shadow-[var(--shadow-pop)]">
          <ArrowDown size={18} />
        </button>
      )}

      {notice && (
        <div role="alert" className="flex items-center gap-2 border-t border-amber-200 bg-amber-50 px-4 py-2 text-sm text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
          <span className="flex-1">{notice}</span>
          <Link to="/app/settings?tab=cuenta" className="font-semibold underline">{tx("Confirmar email")}</Link>
          <button onClick={() => setNotice(null)} aria-label={tx("Cerrar aviso")} className="px-1">×</button>
        </div>
      )}
      <Composer
        quickReplies
        onSend={(text) => void sendText(text, context?.kind === "reply" ? context.id : null)}
        onImage={(f) => setImageFile(f)}
        onVoice={(b, s) => void sendVoice(b, s)}
        onTyping={() => typingChannel.current?.sendTyping()}
        context={context}
        onCancelContext={() => setContext(null)}
        initialText={context?.kind === "edit" ? messages.find((m) => m.id === context.id)?.content ?? "" : ""}
        disabled={busy || !conv}
      />

      {/* Editor de imagen antes de enviar */}
      <AnimatePresence>
        {imageFile && (
          <ImageEditor
            file={imageFile}
            index={1}
            total={1}
            caption={caption}
            setCaption={setCaption}
            sendLabel={tx("Enviar")}
            onCancel={() => setImageFile(null)}
            onSend={(edited, text) => void sendImage(edited, text)}
          />
        )}
      </AnimatePresence>

      {callRole && conv && (
        <VideoCall matchId={matchId} signalKey={conv.signal_key} myId={myId} other={conv.other} role={callRole} onClose={() => setCallRole(null)} />
      )}

      <ReportModal targetId={reportOpen ? conv?.other.id ?? null : null} onClose={() => setReportOpen(false)} />

      {/* Visor de imagen */}
      {lightbox && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/90 p-4" onClick={() => setLightbox(null)} role="dialog" aria-label={tx("Imagen")}>
          <button className="absolute right-4 top-4 grid h-10 w-10 place-items-center rounded-full bg-white/10 text-white" aria-label={tx("Cerrar")}><X size={20} /></button>
          <img src={lightbox} alt="" className="max-h-full max-w-full rounded-lg object-contain" />
        </div>
      )}

      <Modal open={visitOpen} onClose={() => setVisitOpen(false)} title={tx("Proponer una visita")}>
        <div className="space-y-4">
          <Field label={tx("Fecha y hora")}>
            <input type="datetime-local" value={visitWhen} onChange={(e) => setVisitWhen(e.target.value)} className={inputClass} />
          </Field>
          <Field label={tx("Nota (opcional)")}>
            <TextInput value={visitNote} onChange={(e) => setVisitNote(e.target.value)} placeholder={tx("Ej. Llámame al llegar al portal")} maxLength={200} />
          </Field>
          <Button className="w-full" onClick={() => void scheduleVisit()} loading={busy} disabled={!visitWhen}>{tx("Enviar propuesta")}</Button>
        </div>
      </Modal>

      <Modal open={blockOpen} onClose={() => setBlockOpen(false)} title={tx("Bloquear a {{v0}}", { v0: otherName })}>
        <p className="mb-4 text-sm text-muted">{tx("Dejaréis de veros en toda la app y no podrá escribirte. El motivo nos ayuda a moderar.")}</p>
        <div className="space-y-4">
          <Field label={tx("Motivo")}>
            <Select value={blockReason} onChange={(e) => setBlockReason(e.target.value as BlockReason)}>
              {BLOCK_REASON_KEYS.map((v) => <option key={v} value={v}>{blockReasonLabel(v)}</option>)}
            </Select>
          </Field>
          <Field label={tx("Detalles (opcional)")}>
            <textarea value={blockDetails} onChange={(e) => setBlockDetails(e.target.value)} rows={3} maxLength={1000} className={`${inputClass} h-auto py-2.5`} />
          </Field>
          <Button variant="danger" className="w-full" onClick={() => void confirmBlock()} loading={busy}>{tx("Bloquear")}</Button>
        </div>
      </Modal>
    </div>
  );
}
