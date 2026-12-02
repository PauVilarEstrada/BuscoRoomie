import { tx } from "../../lib/tx";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { Phone, PhoneOff, Video } from "lucide-react";
import { onSignal } from "../../lib/realtime";

const RING_VISIBLE_MS = 45_000;

/** Aviso global de videollamada entrante, visible en cualquier pantalla de la app. */
export default function IncomingCall() {
  const navigate = useNavigate();
  const [call, setCall] = useState<{ conv: string; from: string } | null>(null);

  useEffect(() => {
    let timer: number | null = null;
    const off = onSignal((s) => {
      if (s.event !== "call") return;
      const { conv, from, action } = s.payload as { conv: string; from: string; action: "ring" | "cancel" };
      if (action === "cancel") {
        setCall((c) => (c?.conv === conv ? null : c));
        return;
      }
      setCall({ conv, from });
      if (timer) window.clearTimeout(timer);
      timer = window.setTimeout(() => setCall(null), RING_VISIBLE_MS);
      if (document.hidden && typeof Notification !== "undefined" && Notification.permission === "granted") {
        try {
          new Notification("Videollamada entrante", { body: `${from} te está llamando`, icon: "/icons/icon-192.png", tag: `call-${conv}` });
        } catch {
          /* algunos navegadores exigen service worker */
        }
      }
    });
    return () => {
      off();
      if (timer) window.clearTimeout(timer);
    };
  }, []);

  if (!call) return null;

  return (
    <div role="alertdialog" aria-label={tx("Videollamada entrante")} className="pt-safe fixed inset-x-0 top-0 z-[70] flex justify-center p-3">
      <div className="flex w-full max-w-md items-center gap-3 rounded-2xl bg-zinc-900 p-3 text-white shadow-[var(--shadow-pop)]">
        <span className="grid h-11 w-11 shrink-0 animate-pulse place-items-center rounded-full bg-emerald-500"><Video size={20} /></span>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-semibold">{call.from}</span>
          <span className="block text-xs text-white/70">{tx("Videollamada para ver el piso")}</span>
        </span>
        <button onClick={() => setCall(null)} aria-label={tx("Rechazar")} className="grid h-11 w-11 place-items-center rounded-full bg-red-600 hover:bg-red-700"><PhoneOff size={18} /></button>
        <button
          onClick={() => {
            navigate(`/app/messages/${call.conv}?call=answer`);
            setCall(null);
          }}
          aria-label={tx("Contestar")}
          className="grid h-11 w-11 place-items-center rounded-full bg-emerald-500 hover:bg-emerald-600"
        >
          <Phone size={18} />
        </button>
      </div>
    </div>
  );
}
