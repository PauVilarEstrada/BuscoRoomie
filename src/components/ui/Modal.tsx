import { tx } from "../../lib/tx";
import { useEffect, useId, type ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { X } from "lucide-react";

interface Props {
  open: boolean;
  onClose: () => void;
  children: ReactNode;
  title?: string;
  /** Ancho máximo: md (por defecto), lg o xl. */
  size?: "md" | "lg" | "xl";
}

const ENTER_OFFSET_PX = 32;
const SPRING_DAMPING = 28;
const SPRING_STIFFNESS = 340;
const SPRING = { type: "spring", damping: SPRING_DAMPING, stiffness: SPRING_STIFFNESS } as const;

const WIDTHS = { md: "max-w-md", lg: "max-w-lg", xl: "max-w-2xl" } as const;

/** Diálogo accesible: Escape cierra, foco atrapado por el navegador con aria-modal. */
export default function Modal({ open, onClose, children, title, size = "md" }: Props) {
  const titleId = useId();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
    };
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-end justify-center bg-zinc-950/50 backdrop-blur-sm sm:items-center sm:p-4"
          onClick={onClose}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby={title ? titleId : undefined}
            initial={{ y: ENTER_OFFSET_PX, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: ENTER_OFFSET_PX, opacity: 0 }}
            transition={SPRING}
            className={`relative max-h-[92dvh] w-full overflow-y-auto rounded-t-3xl border border-line bg-surface p-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))] shadow-[var(--shadow-pop)] sm:rounded-3xl sm:pb-6 ${WIDTHS[size]}`}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              onClick={onClose}
              aria-label={tx("Cerrar")}
              className="absolute right-3 top-3 grid h-9 w-9 place-items-center rounded-full text-subtle transition hover:bg-surface-2 hover:text-fg"
            >
              <X size={18} />
            </button>
            {title && <h2 id={titleId} className="mb-4 pr-8 text-lg font-bold tracking-tight">{title}</h2>}
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
