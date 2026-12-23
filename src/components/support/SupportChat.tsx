import { SITE } from "../../lib/site";
import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { AnimatePresence, motion } from "framer-motion";
import { MessageCircleQuestion, X, Send, Mail, RotateCcw, Bot } from "lucide-react";
import {
  loadQa, answer, byId, starterQuestions,
  type QaEntry,
} from "../../lib/faqBot";
import { trackEvent } from "../../services/analyticsService";
import { logFaqMiss } from "../../services/supportService";

const SUPPORT_EMAIL = SITE.email;

/** Preguntas que se ofrecen al abrir el chat. */
const STARTERS = ["es-gratis", "como-empiezo", "verificacion-niveles", "seguridad-quedadas", "contacto"];

interface Msg {
  id: number;
  from: "bot" | "user";
  text: string;
  suggestions?: { id: string; question: string }[];
  /** El bot no supo responder → ofrecemos el correo. */
  escalate?: boolean;
}

let seq = 0;

/** Evento global para abrir la ayuda desde cualquier botón (p. ej. la cabecera móvil). */
export const OPEN_SUPPORT_EVENT = "cv:open-support";
export const openSupport = () => window.dispatchEvent(new Event(OPEN_SUPPORT_EVENT));

/**
 * Chat de ayuda. `fab="desktop"` oculta el botón flotante en móvil, donde
 * se abre desde la cabecera para no tapar contenido ni botones.
 */
export default function SupportChat({ fab = "always" }: { fab?: "always" | "desktop" }) {
  const { t, i18n } = useTranslation();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onOpen = () => setOpen(true);
    window.addEventListener(OPEN_SUPPORT_EVENT, onOpen);
    return () => window.removeEventListener(OPEN_SUPPORT_EVENT, onOpen);
  }, []);
  const [entries, setEntries] = useState<QaEntry[]>([]);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [thinking, setThinking] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const lang = i18n.language;

  // Carga diferida del .txt: solo la primera vez que se abre el chat
  useEffect(() => {
    if (!open || entries.length) return;
    void loadQa(lang, SUPPORT_EMAIL).then(setEntries);
  }, [open, lang, entries.length]);

  // Si el usuario cambia de idioma, recargamos la base y reiniciamos
  useEffect(() => {
    if (!entries.length) return;
    void loadQa(lang, SUPPORT_EMAIL).then((e) => { setEntries(e); setMsgs([]); });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lang]);

  // Mensaje de bienvenida
  useEffect(() => {
    if (!open || msgs.length || !entries.length) return;
    setMsgs([{
      id: ++seq,
      from: "bot",
      text: t("support.greeting"),
      suggestions: starterQuestions(entries, STARTERS),
    }]);
  }, [open, entries, msgs.length, t]);

  // Scroll al final con cada mensaje
  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" });
  }, [msgs, thinking]);

  // Cerrar con Escape
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const fallback = useMemo(() => t("support.fallback"), [t]);

  /** Procesa una pregunta escrita por el usuario. */
  function ask(question: string) {
    const q = question.trim();
    if (!q) return;
    setInput("");
    setMsgs((m) => [...m, { id: ++seq, from: "user", text: q }]);
    setThinking(true);

    // Pequeño retardo para que se perciba como una conversación
    window.setTimeout(() => {
      const res = answer(entries, q, fallback);
      setMsgs((m) => [...m, {
        id: ++seq,
        from: "bot",
        text: res.text,
        suggestions: res.suggestions,
        escalate: !res.found,
      }]);
      setThinking(false);
      void trackEvent(res.found ? "support_answered" : "support_unanswered", res.id ?? q.slice(0, 80));
      // Si no supimos responder, lo registramos para ampliar el .txt más adelante
      if (!res.found) void logFaqMiss(q, lang);
    }, 320);
  }

  /** Pulsar una sugerencia: muestra la pregunta y responde directo por id. */
  function askById(id: string, label: string) {
    const entry = byId(entries, id);
    setMsgs((m) => [...m, { id: ++seq, from: "user", text: label }]);
    setThinking(true);
    window.setTimeout(() => {
      setMsgs((m) => [...m, {
        id: ++seq,
        from: "bot",
        text: entry ? entry.answer : fallback,
        escalate: !entry,
      }]);
      setThinking(false);
      void trackEvent("support_answered", id);
    }, 280);
  }

  function reset() {
    setMsgs([]);
  }

  return (
    <>
      {/* Botón flotante */}
      <motion.button
        initial={{ scale: 0, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ delay: 0.6, type: "spring", stiffness: 260, damping: 20 }}
        onClick={() => { setOpen((o) => !o); void trackEvent("support_open", ""); }}
        aria-label={t("support.open")}
        className={`pb-safe fixed right-4 bottom-20 z-40 ${fab === "desktop" ? "hidden md:grid" : "grid"} h-14 w-14 place-items-center rounded-full bg-brand-500 text-white shadow-xl shadow-brand-500/30 transition-transform hover:scale-105 active:scale-95 md:bottom-6`}
      >
        <AnimatePresence mode="wait" initial={false}>
          <motion.span
            key={open ? "close" : "open"}
            initial={{ rotate: -90, opacity: 0 }}
            animate={{ rotate: 0, opacity: 1 }}
            exit={{ rotate: 90, opacity: 0 }}
            transition={{ duration: 0.15 }}
          >
            {open ? <X size={24} /> : <MessageCircleQuestion size={24} />}
          </motion.span>
        </AnimatePresence>
      </motion.button>

      {/* Panel de chat */}
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 24, scale: 0.96 }}
            transition={{ type: "spring", stiffness: 300, damping: 26 }}
            role="dialog"
            aria-label={t("support.title")}
            className="fixed inset-x-3 bottom-24 z-40 flex max-h-[75dvh] flex-col overflow-hidden rounded-3xl border border-line bg-surface shadow-2xl sm:inset-x-auto sm:right-4 sm:w-[380px] md:bottom-24"
          >
            {/* Cabecera */}
            <div className="flex items-center gap-3 bg-gradient-to-r from-brand-500 to-brand-600 px-4 py-3 text-white">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white/20">
                <Bot size={18} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold">{t("support.title")}</p>
                <p className="truncate text-[11px] text-white/80">{t("support.subtitle")}</p>
              </div>
              <button onClick={reset} aria-label={t("support.clear")}
                className="grid h-8 w-8 place-items-center rounded-full transition-colors hover:bg-white/15">
                <RotateCcw size={16} />
              </button>
              <button onClick={() => setOpen(false)} aria-label={t("support.close")}
                className="grid h-8 w-8 place-items-center rounded-full transition-colors hover:bg-white/15">
                <X size={18} />
              </button>
            </div>

            {/* Mensajes */}
            <div ref={listRef} className="flex-1 space-y-3 overflow-y-auto px-4 py-4">
              {msgs.map((m) => (
                <div key={m.id}>
                  <motion.div
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    className={m.from === "user" ? "flex justify-end" : "flex justify-start"}
                  >
                    <p className={[
                      "max-w-[85%] rounded-2xl px-3.5 py-2.5 text-sm whitespace-pre-wrap",
                      m.from === "user"
                        ? "rounded-br-md bg-brand-500 text-white"
                        : "rounded-bl-md bg-surface-2 text-zinc-800 dark:text-zinc-100",
                    ].join(" ")}>
                      {m.text}
                    </p>
                  </motion.div>

                  {/* Derivación al correo cuando no sabe la respuesta */}
                  {m.escalate && (
                    <a
                      href={`mailto:${SUPPORT_EMAIL}`}
                      onClick={() => void trackEvent("support_email_click", "")}
                      className="mt-2 inline-flex items-center gap-2 rounded-full bg-brand-50 px-3.5 py-2 text-xs font-bold text-brand-600 transition-colors hover:bg-brand-100 dark:bg-brand-500/10 dark:text-brand-400 dark:hover:bg-brand-500/20"
                    >
                      <Mail size={14} /> {t("support.email_cta")}
                    </a>
                  )}

                  {/* Preguntas relacionadas */}
                  {m.suggestions && m.suggestions.length > 0 && (
                    <div className="mt-2">
                      <p className="mb-1.5 text-[11px] font-semibold text-subtle">{t("support.related")}</p>
                      <div className="flex flex-wrap gap-1.5">
                        {m.suggestions.map((s) => (
                          <button
                            key={s.id}
                            onClick={() => askById(s.id, s.question)}
                            className="rounded-full border border-line px-3 py-1.5 text-left text-xs text-zinc-600 transition-colors hover:border-brand-400 hover:text-brand-600 dark:text-zinc-300 dark:hover:border-brand-500 dark:hover:text-brand-400"
                          >
                            {s.question}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ))}

              {thinking && (
                <div className="flex justify-start">
                  <span className="flex gap-1 rounded-2xl rounded-bl-md bg-surface-2 px-3.5 py-3">
                    {[0, 1, 2].map((i) => (
                      <motion.span
                        key={i}
                        animate={{ opacity: [0.3, 1, 0.3] }}
                        transition={{ duration: 1, repeat: Infinity, delay: i * 0.15 }}
                        className="h-1.5 w-1.5 rounded-full bg-zinc-400"
                      />
                    ))}
                  </span>
                </div>
              )}
            </div>

            {/* Entrada */}
            <form
              onSubmit={(e) => { e.preventDefault(); ask(input); }}
              className="border-t border-line p-3"
            >
              <div className="flex items-center gap-2">
                <input
                  ref={inputRef}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder={t("support.placeholder")}
                  className="min-w-0 flex-1 rounded-full border border-line bg-surface-2 px-4 py-2.5 text-sm outline-none focus:border-brand-400"
                />
                <button
                  type="submit"
                  disabled={!input.trim()}
                  aria-label={t("support.send")}
                  className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-brand-500 text-white transition-opacity disabled:opacity-40"
                >
                  <Send size={16} />
                </button>
              </div>
              <p className="mt-2 text-center text-[10px] text-subtle">{t("support.bot_note")}</p>
            </form>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
