import { tx } from "../../lib/tx";
import { CalendarClock, ShieldCheck } from "lucide-react";
import Modal from "../ui/Modal";
import Button from "../ui/Button";

/**
 * Aviso de límite diario. Convivo es gratis: los límites existen solo como
 * protección anti-spam y se reinician cada día a las 11:00.
 */
export default function DailyLimitModal({ open, onClose }: {
  open: boolean;
  onClose: () => void;
  reason?: "limit";
}) {
  return (
    <Modal open={open} onClose={onClose}>
      <div className="text-center">
        <span className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-brand-50 text-brand-600 dark:bg-brand-500/10 dark:text-brand-300">
          <CalendarClock size={26} />
        </span>
        <h2 className="text-xl font-bold tracking-tight">{tx("Has llegado al límite de hoy")}</h2>
        <p className="mt-2 text-sm text-muted">
          {tx("Convivo es 100&nbsp;% gratis. Para proteger a la comunidad del spam, cada cuenta tiene un máximo diario de likes y chats nuevos. Se reinicia mañana a las 11:00.")}
        </p>
        <p className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300">
          <ShieldCheck size={14} /> {tx("Mientras, responde a tus matches: los mensajes no tienen límite")}
        </p>
      </div>
      <Button className="mt-6 w-full" onClick={onClose}>{tx("Entendido")}</Button>
    </Modal>
  );
}
