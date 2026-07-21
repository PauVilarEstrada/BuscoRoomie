import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams, Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { AnimatePresence } from "framer-motion";
import ImageEditor from "../../components/chat/ImageEditor";
import { ArrowLeft, Send, ShieldBan, ImagePlus, Check, CheckCheck, CalendarPlus, Languages, Mic, Trash2 } from "lucide-react";
import VoicePlayer from "../../components/chat/VoicePlayer";
import Button from "../../components/ui/Button";
import Modal from "../../components/ui/Modal";
import { Select, TextInput, inputClass } from "../../components/ui/forms";
import { proposeVisit, translateText } from "../../services/visitService";
import {
  getConversation, getMessages, sendMessage, sendImageMessage, messageImageUrl,
  sendAudioMessage, messageAudioUrl,
  subscribeToMessages, subscribeTyping, blockUser, markConversationRead,
} from "../../services/chatService";
import { avatarUrl } from "../../lib/avatar";
import PresenceDot from "../../components/ui/PresenceDot";
import { useProfileStore } from "../../stores/profileStore";
import { BLOCK_REASONS } from "../../lib/labels";
import { LANGUAGES } from "../../lib/i18n";
import { closeChannel } from "../../lib/realtime";
import type { Message, BlockReason, Photo } from "../../types/db";

interface Other { id: string; name: string; photos?: Photo[]; last_active_at?: string | null }

export default function Chat() {
  const { matchId } = useParams<{ matchId: string }>();
  const navigate = useNavigate();
  const { i18n } = useTranslation();
  const profile = useProfileStore((s) => s.profile);

  const [other, setOther] = useState<Other | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState("");
  const [blockOpen, setBlockOpen] = useState(false);
  const [blockReason, setBlockReason] = useState<BlockReason>("spam");
  const [blockDetails, setBlockDetails] = useState("");
  const [blocking, setBlocking] = useState(false);
  const [sendingImg, setSendingImg] = useState(false);
  const [otherTyping, setOtherTyping] = useState(false);
  const [visitOpen, setVisitOpen] = useState(false);
  const [visitWhen, setVisitWhen] = useState("");
  const [visitNote, setVisitNote] = useState("");
  const [translations, setTranslations] = useState<Record<string, string>>({});
  const [translating, setTranslating] = useState<Set<string>>(new Set());
  const bottomRef = useRef<HTMLDivElement>(null);
  const imgInputRef = useRef<HTMLInputElement>(null);
  const typingRef = useRef<(() => void) | null>(null);
  const typingTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Cargar conversación + suscripción realtime
  useEffect(() => {
    if (!matchId || !profile) return;
    getConversation(matchId, profile.id).then((c) => setOther(c?.other ?? null));
    getMessages(matchId).then(setMessages);
    void markConversationRead(matchId); // quita el badge de no leídos
    const channel = subscribeToMessages(
      matchId,
      (m) => {
        setMessages((prev) => (prev.some((x) => x.id === m.id) ? prev : [...prev, m]));
        if (m.sender_id !== profile.id) { setOtherTyping(false); void markConversationRead(matchId); }
      },
      (m) => {
        // Doble check: el otro ha leído nuestros mensajes
        setMessages((prev) => prev.map((x) => (x.id === m.id ? { ...x, read: m.read } : x)));
      }
    );
    const { channel: typingCh, sendTyping } = subscribeTyping(matchId, profile.id, () => {
      setOtherTyping(true);
      if (typingTimer.current) clearTimeout(typingTimer.current);
      typingTimer.current = setTimeout(() => setOtherTyping(false), 3000);
    });
    typingRef.current = sendTyping;
    return () => { closeChannel(channel); closeChannel(typingCh); };
  }, [matchId, profile]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  async function send() {
    const content = draft.trim();
    if (!content || !matchId || !profile) return;
    setDraft("");
    try {
      await sendMessage(matchId, profile.id, content);
    } catch {
      setDraft(content); // p. ej. bloqueado por RLS
    }
  }

  // Cola de imágenes a editar antes de enviar (se procesan de una en una)
  const [editQueue, setEditQueue] = useState<File[]>([]);
  const [editIndex, setEditIndex] = useState(0);
  const [editCaption, setEditCaption] = useState("");

  function pickImages(files: FileList | null) {
    const list = files ? Array.from(files).filter((f) => f.type.startsWith("image/")) : [];
    if (!list.length) return;
    setEditQueue(list);
    setEditIndex(0);
    setEditCaption("");
  }

  async function sendEdited(edited: File, caption: string) {
    if (!matchId || !profile) return;
    setSendingImg(true);
    try {
      await sendImageMessage(matchId, profile.id, edited, caption);
    } catch { /* bloqueado o error */ } finally {
      setSendingImg(false);
    }
    // Siguiente imagen de la cola, o cerrar
    if (editIndex + 1 < editQueue.length) { setEditIndex((i) => i + 1); setEditCaption(""); }
    else { setEditQueue([]); setEditIndex(0); setEditCaption(""); }
  }

  function cancelEdit() { setEditQueue([]); setEditIndex(0); setEditCaption(""); }

  // ---------- Notas de voz ----------
  const [recording, setRecording] = useState(false);
  const [recSecs, setRecSecs] = useState(0);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const recTimerRef = useRef<number | null>(null);
  const cancelledRef = useRef(false);

  async function startRecording() {
    if (recording) return;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mime = MediaRecorder.isTypeSupported("audio/webm") ? "audio/webm"
        : MediaRecorder.isTypeSupported("audio/mp4") ? "audio/mp4" : "";
      const rec = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
      chunksRef.current = [];
      cancelledRef.current = false;
      rec.ondataavailable = (e) => { if (e.data.size) chunksRef.current.push(e.data); };
      rec.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        if (recTimerRef.current) { clearInterval(recTimerRef.current); recTimerRef.current = null; }
        const secs = recSecs;
        setRecording(false);
        setRecSecs(0);
        if (cancelledRef.current || chunksRef.current.length === 0) return;
        const blob = new Blob(chunksRef.current, { type: mime || "audio/webm" });
        void sendVoice(blob, secs);
      };
      recorderRef.current = rec;
      rec.start();
      setRecording(true);
      setRecSecs(0);
      recTimerRef.current = window.setInterval(() => setRecSecs((s) => {
        if (s >= 120) { stopRecording(); return s; } // tope 2 min
        return s + 1;
      }), 1000);
    } catch {
      alert("No se pudo acceder al micrófono. Revisa los permisos del navegador.");
    }
  }

  function stopRecording() {
    cancelledRef.current = false;
    recorderRef.current?.stop();
  }
  function cancelRecording() {
    cancelledRef.current = true;
    recorderRef.current?.stop();
  }

  async function sendVoice(blob: Blob, secs: number) {
    if (!matchId || !profile) return;
    setSendingImg(true);
    try { await sendAudioMessage(matchId, profile.id, blob, Math.max(1, secs)); }
    catch { /* bloqueado o error */ } finally { setSendingImg(false); }
  }

  async function scheduleVisit() {
    if (!matchId || !visitWhen) return;
    await proposeVisit(matchId, visitWhen, visitNote).catch(() => {});
    setVisitOpen(false);
    setVisitNote("");
    await sendMessage(matchId, profile!.id, `📅 Te he propuesto una visita: ${new Date(visitWhen).toLocaleString("es-ES")}${visitNote ? ` — ${visitNote}` : ""}`).catch(() => {});
  }

  // Idioma al que traducir: el del usuario por defecto, o el que elija (guardado)
  const [transLang, setTransLang] = useState<string>(
    () => localStorage.getItem("br-translate-lang") || (i18n.language || "es").split("-")[0]
  );
  const [langMenuFor, setLangMenuFor] = useState<string | null>(null);

  async function translate(m: Message, lang?: string) {
    const to = lang ?? transLang;
    if (translations[m.id] && !lang) { setTranslations((t) => { const n = { ...t }; delete n[m.id]; return n; }); return; }
    if (lang) { setTransLang(lang); localStorage.setItem("br-translate-lang", lang); setLangMenuFor(null); }
    setTranslating((s) => new Set(s).add(m.id));
    const res = await translateText(m.content, to);
    setTranslating((s) => { const n = new Set(s); n.delete(m.id); return n; });
    setTranslations((t) => ({ ...t, [m.id]: res ?? "No se pudo traducir el mensaje." }));
  }

  const icebreakers = other
    ? [`¡Hola ${other.name}! ¿Sigue disponible?`, "¿Cómo es la convivencia en el piso?", "¿Podríamos vernos para una visita?"]
    : [];

  async function confirmBlock() {
    if (!profile || !other) return;
    setBlocking(true);
    try {
      await blockUser(profile.id, other.id, blockReason, blockDetails);
      navigate("/app/messages");
    } finally {
      setBlocking(false);
    }
  }

  const avatar = other ? avatarUrl(other.photos) : null;

  return (
    <div className="flex h-[calc(100dvh-160px)] flex-col md:h-[calc(100dvh-64px)]">
      {/* Cabecera */}
      <div className="flex items-center gap-3 border-b border-zinc-200 pb-3 dark:border-zinc-800">
        <Link to="/app/messages" className="text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100">
          <ArrowLeft size={20} />
        </Link>
        {avatar ? (
          <img src={avatar} alt="" className="h-9 w-9 rounded-full object-cover" />
        ) : (
          <span className="grid h-9 w-9 place-items-center rounded-full bg-brand-50 font-bold text-brand-500 dark:bg-brand-500/10">
            {other?.name?.[0] ?? "?"}
          </span>
        )}
        <div className="flex-1">
          <span className="font-semibold">{other?.name ?? "…"}</span>
          <div><PresenceDot lastActiveAt={other?.last_active_at} showLabel /></div>
        </div>
        <button onClick={() => setVisitOpen(true)} aria-label="Proponer visita"
          className="grid h-9 w-9 place-items-center rounded-full text-zinc-400 transition hover:bg-brand-50 hover:text-brand-500 dark:hover:bg-brand-500/10">
          <CalendarPlus size={19} />
        </button>
        <button onClick={() => setBlockOpen(true)} aria-label="Bloquear usuario"
          className="grid h-9 w-9 place-items-center rounded-full text-zinc-400 transition hover:bg-red-50 hover:text-red-500 dark:hover:bg-red-500/10">
          <ShieldBan size={19} />
        </button>
      </div>

      {/* Mensajes */}
      <div className="flex-1 space-y-2 overflow-y-auto py-4">
        {messages.length === 0 && (
          <div className="flex flex-col items-center gap-2 py-8 text-center">
            <p className="text-sm text-zinc-400">Rompe el hielo 👇</p>
            <div className="flex flex-wrap justify-center gap-2">
              {icebreakers.map((t) => (
                <button key={t} onClick={() => setDraft(t)}
                  className="rounded-full border border-zinc-200 px-3 py-1.5 text-xs font-medium text-zinc-600 hover:border-brand-400 hover:text-brand-500 dark:border-zinc-700 dark:text-zinc-400">
                  {t}
                </button>
              ))}
            </div>
          </div>
        )}
        {messages.map((m) => {
          const mine = m.sender_id === profile?.id;
          return (
            <div key={m.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
              <div className={`max-w-[75%] overflow-hidden rounded-2xl text-sm ${
                m.image_path ? "p-1" : m.audio_path ? "px-3 py-1" : "px-4 py-2"
              } ${
                mine
                  ? "rounded-br-md bg-brand-500 text-white"
                  : "rounded-bl-md bg-zinc-100 dark:bg-zinc-800"
              }`}>
                {m.image_path && (
                  <a href={messageImageUrl(m.image_path)} target="_blank" rel="noreferrer">
                    <img src={messageImageUrl(m.image_path)} alt="" className="max-h-64 rounded-xl object-cover" />
                  </a>
                )}
                {m.audio_path && (
                  <VoicePlayer url={messageAudioUrl(m.audio_path)} secs={m.audio_secs} mine={mine} />
                )}
                {m.content && <span className={m.image_path ? "block px-3 py-1" : ""}>{m.content}</span>}
                {translations[m.id] && (
                  <span className={`mt-1 block border-t pt-1 text-xs italic ${mine ? "border-white/20 text-white/80" : "border-zinc-200 text-zinc-500 dark:border-zinc-700"}`}>
                    {translations[m.id]}
                  </span>
                )}
                <span className={`flex items-center justify-end gap-1 text-[10px] ${m.image_path ? "px-2 pb-1" : "mt-0.5"} ${mine ? "text-white/70" : "text-zinc-400"}`}>
                  {!mine && m.content && (
                    <span className="relative mr-auto inline-flex items-center gap-0.5">
                      <button onClick={() => translate(m)} disabled={translating.has(m.id)} className="inline-flex items-center gap-0.5 hover:text-brand-500 disabled:opacity-60" aria-label="Traducir">
                        <Languages size={12} /> {translating.has(m.id) ? "Traduciendo…" : translations[m.id] ? "Original" : "Traducir"}
                      </button>
                      {/* Elegir otro idioma */}
                      <button onClick={() => setLangMenuFor(langMenuFor === m.id ? null : m.id)} className="rounded px-0.5 text-sm hover:text-brand-500" aria-label="Cambiar idioma de traducción">
                        {LANGUAGES.find((l) => l.code === transLang)?.flag ?? "🌐"} ▾
                      </button>
                      {langMenuFor === m.id && (
                        <>
                          {/* Fondo para cerrar al tocar fuera */}
                          <div className="fixed inset-0 z-40" onClick={() => setLangMenuFor(null)} />
                          <div className="absolute bottom-6 left-0 z-50 w-56 overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-2xl dark:border-zinc-700 dark:bg-zinc-800">
                            <p className="border-b border-zinc-100 px-3 py-2 text-xs font-bold text-zinc-500 dark:border-zinc-700 dark:text-zinc-400">Traducir a…</p>
                            <div className="max-h-72 overflow-y-auto p-1">
                              {LANGUAGES.map((l) => (
                                <button key={l.code} onClick={() => translate(m, l.code)}
                                  className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-sm hover:bg-zinc-100 dark:hover:bg-zinc-700 ${transLang === l.code ? "font-bold text-brand-500" : "text-zinc-700 dark:text-zinc-200"}`}>
                                  <span className="text-base">{l.flag}</span> {l.name}
                                  {transLang === l.code && <Check size={14} className="ml-auto" />}
                                </button>
                              ))}
                            </div>
                          </div>
                        </>
                      )}
                    </span>
                  )}
                  {new Date(m.created_at).toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" })}
                  {mine && (m.read ? <CheckCheck size={13} className="text-sky-200" /> : <Check size={13} />)}
                </span>
              </div>
            </div>
          );
        })}
        {otherTyping && (
          <div className="flex justify-start">
            <div className="flex items-center gap-1 rounded-2xl rounded-bl-md bg-zinc-100 px-4 py-3 dark:bg-zinc-800">
              <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-zinc-400 [animation-delay:-0.3s]" />
              <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-zinc-400 [animation-delay:-0.15s]" />
              <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-zinc-400" />
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <div className="flex gap-2 border-t border-zinc-200 pt-3 dark:border-zinc-800">
        {recording ? (
          /* Modo grabación: cancelar · tiempo · enviar */
          <div className="flex flex-1 items-center gap-3 rounded-xl border border-red-300 bg-red-50 px-4 dark:border-red-500/40 dark:bg-red-500/10">
            <button onClick={cancelRecording} aria-label="Cancelar" className="text-red-500 hover:text-red-600">
              <Trash2 size={18} />
            </button>
            <span className="flex items-center gap-2 text-sm font-semibold text-red-500">
              <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-red-500" />
              {Math.floor(recSecs / 60)}:{(recSecs % 60).toString().padStart(2, "0")}
            </span>
            <span className="flex-1" />
            <button onClick={stopRecording} aria-label="Enviar nota de voz"
              className="grid h-9 w-9 place-items-center rounded-full bg-brand-500 text-white hover:bg-brand-600">
              <Send size={16} />
            </button>
          </div>
        ) : (
          <>
            <button onClick={() => imgInputRef.current?.click()} aria-label="Enviar imagen" disabled={sendingImg}
              className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-zinc-200 text-zinc-500 transition hover:text-brand-500 disabled:opacity-50 dark:border-zinc-700">
              {sendingImg ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-brand-500 border-t-transparent" /> : <ImagePlus size={18} />}
            </button>
            <input ref={imgInputRef} type="file" accept="image/*" multiple hidden
              onChange={(e) => { pickImages(e.target.files); e.target.value = ""; }} />
            <input
              value={draft}
              onChange={(e) => { setDraft(e.target.value); typingRef.current?.(); }}
              onKeyDown={(e) => e.key === "Enter" && send()}
              placeholder="Escribe un mensaje…"
              className={inputClass}
            />
            {draft.trim() ? (
              <button onClick={send} aria-label="Enviar"
                className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-brand-500 text-white transition hover:bg-brand-600">
                <Send size={18} />
              </button>
            ) : (
              <button onClick={startRecording} aria-label="Grabar nota de voz" disabled={sendingImg}
                className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-brand-500 text-white transition hover:bg-brand-600 disabled:opacity-50">
                <Mic size={18} />
              </button>
            )}
          </>
        )}
      </div>

      {/* Editor de imagen antes de enviar (recorte, pincel, mensaje) */}
      <AnimatePresence>
        {editQueue.length > 0 && (
          <ImageEditor
            file={editQueue[editIndex]}
            index={editIndex + 1}
            total={editQueue.length}
            caption={editCaption}
            setCaption={setEditCaption}
            onSend={sendEdited}
            onCancel={cancelEdit}
            sendLabel={editIndex + 1 < editQueue.length ? "Siguiente" : "Enviar"}
          />
        )}
      </AnimatePresence>

      {/* Modal proponer visita */}
      <Modal open={visitOpen} onClose={() => setVisitOpen(false)}>
        <h2 className="flex items-center gap-2 text-lg font-bold"><CalendarPlus size={18} /> Proponer una visita</h2>
        <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">Acordad día y hora para ver el piso o conoceros.</p>
        <div className="mt-4 flex flex-col gap-3">
          <TextInput type="datetime-local" value={visitWhen} onChange={(e) => setVisitWhen(e.target.value)} />
          <TextInput value={visitNote} onChange={(e) => setVisitNote(e.target.value)} placeholder="Nota (ej. en la puerta del portal)" />
        </div>
        <div className="mt-5 flex gap-3">
          <Button variant="secondary" className="flex-1" onClick={() => setVisitOpen(false)}>Cancelar</Button>
          <Button className="flex-1" disabled={!visitWhen} onClick={scheduleVisit}>Proponer</Button>
        </div>
      </Modal>

      {/* Modal de bloqueo (con motivo obligatorio) */}
      <Modal open={blockOpen} onClose={() => setBlockOpen(false)}>
        <h2 className="text-lg font-bold">Bloquear a {other?.name}</h2>
        <p className="mt-2 text-sm text-zinc-500 dark:text-zinc-400">
          No podréis escribiros y dejaréis de aparecer el uno al otro.
          Cuéntanos el motivo: <strong>esta información nos ayuda a detectar y expulsar
          a usuarios que incumplen las normas</strong> y a mejorar la seguridad de BuscoRoomie.
        </p>
        <div className="mt-4 flex flex-col gap-3">
          <Select value={blockReason} onChange={(e) => setBlockReason(e.target.value as BlockReason)}>
            {Object.entries(BLOCK_REASONS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </Select>
          <textarea
            rows={3}
            value={blockDetails}
            onChange={(e) => setBlockDetails(e.target.value)}
            placeholder="Explica brevemente qué ha pasado (opcional pero muy útil)"
            className={inputClass}
          />
        </div>
        <div className="mt-5 flex gap-3">
          <Button variant="secondary" className="flex-1" onClick={() => setBlockOpen(false)}>Cancelar</Button>
          <Button className="flex-1 !bg-red-500 hover:!bg-red-600" disabled={blocking} onClick={confirmBlock}>
            {blocking ? "Bloqueando…" : "Bloquear"}
          </Button>
        </div>
      </Modal>
    </div>
  );
}
