import { tx } from "../../lib/tx";
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router";
import { CheckCircle2, ChevronRight, Circle, Sparkles, X } from "lucide-react";
import { useAuthStore } from "../../stores/authStore";
import { useProfileStore } from "../../stores/profileStore";
import { listConversations } from "../../services/chatService";
import { useInstallState } from "../../lib/pwa";
import { one } from "../../types/db";

const DISMISS_KEY = "cv-first-steps-dismissed";
const MIN_BIO = 30;
const MIN_FLAT_PHOTOS = 3;
const PERCENT = 100;
const VISIBLE_PENDING = 2;

interface Step {
  id: string;
  label: string;
  done: boolean;
  to: string;
}

/**
 * Guía de primeros pasos: lista corta de tareas con progreso que desaparece
 * al completarse (o si el usuario la cierra). Ayuda a que el perfil funcione.
 */
export default function FirstSteps() {
  const profile = useProfileStore((s) => s.profile);
  const user = useAuthStore((s) => s.user);
  const { installed } = useInstallState();
  const [hasChat, setHasChat] = useState<boolean | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [dismissed, setDismissed] = useState(() => {
    try {
      return localStorage.getItem(DISMISS_KEY) === "1";
    } catch {
      return false;
    }
  });

  useEffect(() => {
    if (dismissed) return;
    void (async () => setHasChat((await listConversations().catch(() => [])).some((c) => c.last_message)))();
  }, [dismissed]);

  const steps = useMemo<Step[]>(() => {
    if (!profile) return [];
    const personPhotos = profile.photos?.filter((p) => p.kind === "person").length ?? 0;
    const flatPhotos = profile.photos?.filter((p) => p.kind === "flat").length ?? 0;
    const provider = profile.role === "room_provider";
    const list: Step[] = [
      { id: "photo", label: tx("Sube una foto tuya"), done: personPhotos > 0, to: "/app/settings" },
      { id: "bio", label: tx("Escribe una bio de 2–3 frases"), done: (profile.bio ?? "").trim().length >= MIN_BIO, to: "/app/settings" },
      ...(provider
        ? [
            { id: "flat", label: tx("Añade 3 fotos del piso"), done: flatPhotos >= MIN_FLAT_PHOTOS, to: "/app/settings" },
            { id: "verify", label: tx("Verifica tu piso"), done: Boolean(one(profile.provider_profiles)?.verified_at), to: "/app/stats" },
          ]
        : [{ id: "swipe", label: tx("Haz tu primer match en RoomMatch"), done: Boolean(hasChat), to: "/app/match" }]),
      { id: "email", label: tx("Confirma tu email"), done: Boolean(user?.emailConfirmed), to: "/app/settings?tab=cuenta" },
      { id: "chat", label: tx("Envía tu primer mensaje"), done: Boolean(hasChat), to: "/app/messages" },
      { id: "install", label: tx("Instala la app en tu móvil"), done: installed, to: "/app/settings?tab=app" },
    ];
    return list;
  }, [profile, user, hasChat, installed]);

  const done = steps.filter((s) => s.done).length;
  // Compacto por defecto: solo los siguientes pasos pendientes.
  const shown = expanded ? steps : steps.filter((s) => !s.done).slice(0, VISIBLE_PENDING);
  if (dismissed || !profile || steps.length === 0 || done === steps.length || hasChat === null) return null;

  const dismiss = () => {
    setDismissed(true);
    try {
      localStorage.setItem(DISMISS_KEY, "1");
    } catch {
      /* sin almacenamiento */
    }
  };

  return (
    <section className="card mb-4 p-4" aria-label={tx("Primeros pasos")}>
      <div className="flex items-start gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-500/10 dark:text-brand-300"><Sparkles size={20} /></span>
        <div className="min-w-0 flex-1">
          <p className="font-semibold">{tx("Completa tu perfil (")}{done}/{steps.length})</p>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-2">
            <div className="h-full rounded-full bg-brand-600 transition-all" style={{ width: `${(done / steps.length) * PERCENT}%` }} />
          </div>
        </div>
        <button onClick={dismiss} aria-label={tx("Ocultar")} className="grid h-8 w-8 place-items-center rounded-full text-subtle hover:bg-surface-2"><X size={16} /></button>
      </div>
      <ul className="mt-3 grid gap-1 sm:grid-cols-2">
        {shown.map((s) => (
          <li key={s.id}>
            <Link to={s.to} className={`flex items-center gap-2 rounded-xl px-2 py-1.5 text-sm transition hover:bg-surface-2 ${s.done ? "text-subtle line-through" : ""}`}>
              {s.done ? <CheckCircle2 size={17} className="shrink-0 text-emerald-500" /> : <Circle size={17} className="shrink-0 text-subtle" />}
              <span className="flex-1">{s.label}</span>
              {!s.done && <ChevronRight size={15} className="text-subtle" />}
            </Link>
          </li>
        ))}
      </ul>
      <button onClick={() => setExpanded((v) => !v)} className="mt-1 px-2 text-xs font-semibold text-brand-600 dark:text-brand-300">
        {expanded ? tx("Ver menos") : tx("Ver todos los pasos ({{v0}})", { v0: steps.length })}
      </button>
    </section>
  );
}
