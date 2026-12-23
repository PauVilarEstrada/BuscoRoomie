import { tx } from "../../lib/tx";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { ImagePlus, Mic, Pencil, Send, Square, Trash2, X, Zap } from "lucide-react";
import QuickReplies from "./QuickReplies";
import { useVoiceRecorder } from "./useVoiceRecorder";

const MAX_LENGTH = 2000;
const MAX_ROWS_PX = 160;
const TYPING_THROTTLE_MS = 2500;
const SECONDS_PER_MINUTE = 60;
const PAD = 2;

export interface ComposerContext {
  kind: "reply" | "edit";
  id: string;
  label: string;
  preview: string;
}

interface Props {
  onSend: (text: string) => void;
  onImage: (file: File) => void;
  onVoice?: (blob: Blob, secs: number) => void;
  onTyping?: () => void;
  context: ComposerContext | null;
  onCancelContext: () => void;
  /** Texto inicial (al editar un mensaje). */
  initialText?: string;
  disabled?: boolean;
  placeholder?: string;
  /** Muestra el botón de respuestas rápidas (plantillas guardadas). */
  quickReplies?: boolean;
}

const clock = (s: number) => `${Math.floor(s / SECONDS_PER_MINUTE)}:${String(s % SECONDS_PER_MINUTE).padStart(PAD, "0")}`;

/** Caja de escritura: texto multilínea, adjuntar foto, nota de voz y modo respuesta/edición. */
export default function Composer({ onSend, onImage, onVoice, onTyping, context, onCancelContext, initialText = "", disabled, placeholder = tx("Escribe un mensaje"), quickReplies = false }: Props) {
  const [text, setText] = useState(initialText);
  const [showQuick, setShowQuick] = useState(false);
  const area = useRef<HTMLTextAreaElement>(null);
  const file = useRef<HTMLInputElement>(null);
  const lastTyping = useRef(0);
  const voice = useVoiceRecorder((blob, secs) => onVoice?.(blob, secs));

  useEffect(() => {
    setText(initialText);
    area.current?.focus();
  }, [initialText, context?.id]);

  useEffect(() => {
    const el = area.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, MAX_ROWS_PX)}px`;
  }, [text]);

  const submit = () => {
    const value = text.trim();
    if (!value || disabled) return;
    onSend(value);
    setText("");
  };

  const onKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      submit();
    }
    if (e.key === "Escape" && context) onCancelContext();
  };

  const change = (value: string) => {
    setText(value);
    if (onTyping && Date.now() - lastTyping.current > TYPING_THROTTLE_MS) {
      lastTyping.current = Date.now();
      onTyping();
    }
  };

  if (voice.recording) {
    return (
      <div className="flex items-center gap-3 border-t border-line bg-surface px-3 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
        <button onClick={voice.cancel} aria-label={tx("Descartar nota de voz")} className="grid h-11 w-11 place-items-center rounded-full text-red-600 hover:bg-red-50 dark:hover:bg-red-500/10">
          <Trash2 size={20} />
        </button>
        <div className="flex flex-1 items-center gap-3 rounded-full bg-surface-2 px-4 py-2.5">
          <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-red-500" />
          <span className="font-mono text-sm tabular-nums">{clock(voice.seconds)}</span>
          <span className="text-xs text-subtle">/ {clock(voice.maxSeconds)}</span>
        </div>
        <button onClick={voice.stop} aria-label={tx("Enviar nota de voz")} className="grid h-11 w-11 place-items-center rounded-full bg-brand-600 text-white shadow-sm hover:bg-brand-700">
          <Square size={16} fill="currentColor" />
        </button>
      </div>
    );
  }

  return (
    <div className="border-t border-line bg-surface pb-safe">
      {context && (
        <div className="flex items-center gap-3 border-b border-line px-4 py-2">
          {context.kind === "edit" ? <Pencil size={16} className="text-brand-600 dark:text-brand-300" /> : <span className="h-8 w-1 rounded-full bg-brand-500" />}
          <div className="min-w-0 flex-1 text-sm">
            <p className="font-semibold text-brand-600 dark:text-brand-300">{context.label}</p>
            <p className="truncate text-muted">{context.preview}</p>
          </div>
          <button onClick={onCancelContext} aria-label={tx("Cancelar")} className="grid h-8 w-8 place-items-center rounded-full text-subtle hover:bg-surface-2">
            <X size={16} />
          </button>
        </div>
      )}
      {showQuick && (
        <QuickReplies draft={text} onClose={() => setShowQuick(false)}
          onPick={(t) => { setText(t); setShowQuick(false); area.current?.focus(); }} />
      )}
      {voice.error && <p className="px-4 pt-2 text-xs text-red-600">{voice.error}</p>}
      <div className="flex items-end gap-2 px-3 py-2.5">
        {quickReplies && context?.kind !== "edit" && (
          <button onClick={() => setShowQuick((v) => !v)} aria-label={tx("Respuestas rápidas")} aria-expanded={showQuick}
            className={`grid h-11 w-11 shrink-0 place-items-center rounded-full transition hover:bg-surface-2 ${showQuick ? "text-brand-600 dark:text-brand-300" : "text-muted hover:text-fg"}`}>
            <Zap size={20} />
          </button>
        )}
        {context?.kind !== "edit" && (
          <>
            <button onClick={() => file.current?.click()} disabled={disabled} aria-label={tx("Enviar foto")} className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-muted transition hover:bg-surface-2 hover:text-fg">
              <ImagePlus size={21} />
            </button>
            <input
              ref={file}
              type="file"
              accept="image/*"
              hidden
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) onImage(f);
                if (file.current) file.current.value = "";
              }}
            />
          </>
        )}
        <textarea
          ref={area}
          value={text}
          onChange={(e) => change(e.target.value)}
          onKeyDown={onKey}
          rows={1}
          maxLength={MAX_LENGTH}
          disabled={disabled}
          placeholder={placeholder}
          aria-label={tx("Mensaje")}
          className="max-h-40 min-h-11 flex-1 resize-none rounded-[22px] border border-line bg-surface-2 px-4 py-2.5 text-[15px] leading-6 outline-none transition placeholder:text-subtle focus:border-brand-400 focus:bg-surface"
        />
        {text.trim() || !onVoice || context?.kind === "edit" ? (
          <button onClick={submit} disabled={!text.trim() || disabled} aria-label={tx("Enviar")} className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-brand-600 text-white shadow-sm transition hover:bg-brand-700 disabled:opacity-40">
            <Send size={18} />
          </button>
        ) : (
          <button onClick={() => void voice.start()} disabled={disabled} aria-label={tx("Grabar nota de voz")} className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-muted transition hover:bg-surface-2 hover:text-fg">
            <Mic size={21} />
          </button>
        )}
      </div>
    </div>
  );
}
