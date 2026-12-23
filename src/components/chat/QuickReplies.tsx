import { tx } from "../../lib/tx";
import { useEffect, useState } from "react";
import { Plus, Trash2, X } from "lucide-react";
import { addQuickReply, deleteQuickReply, listQuickReplies, type QuickReply } from "../../services/listingService";

/** Plantillas de ejemplo para empezar (se guardan al tocarlas). */
const SUGGESTED = [
  tx("¡Hola! Gracias por escribir. La habitación sigue disponible. ¿Cuándo te vendría bien verla?"),
  tx("El alquiler incluye gastos de agua, luz e internet. La fianza es de un mes."),
  tx("¿Podrías contarme un poco a qué te dedicas y cuánto tiempo te quedarías?"),
  tx("Lo siento, la habitación ya no está disponible. ¡Mucha suerte con la búsqueda!"),
];

const MAX = 10;

/** Panel de respuestas rápidas sobre la caja de escritura. */
export default function QuickReplies({ draft, onPick, onClose }: {
  draft: string;
  onPick: (text: string) => void;
  onClose: () => void;
}) {
  const [items, setItems] = useState<QuickReply[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void (async () => setItems(await listQuickReplies().catch(() => [])))();
  }, []);

  async function save(body: string) {
    setError(null);
    try {
      const r = await addQuickReply(body.trim());
      setItems((xs) => [...(xs ?? []), r]);
    } catch (e) {
      setError(e instanceof Error ? e.message : tx("No se pudo guardar."));
    }
  }

  async function remove(id: string) {
    setItems((xs) => xs?.filter((x) => x.id !== id) ?? null);
    await deleteQuickReply(id).catch(() => undefined);
  }

  const canSaveDraft = draft.trim().length > 0 && (items?.length ?? 0) < MAX && !items?.some((x) => x.body === draft.trim());
  const suggestions = SUGGESTED.filter((s) => !items?.some((x) => x.body === s));

  return (
    <div className="border-b border-line px-3 py-2" role="dialog" aria-label={tx("Respuestas rápidas")}>
      <div className="mb-1.5 flex items-center justify-between">
        <p className="text-xs font-semibold text-muted">{tx("Respuestas rápidas")}</p>
        <button onClick={onClose} aria-label={tx("Cerrar")} className="grid h-7 w-7 place-items-center rounded-full text-subtle hover:bg-surface-2"><X size={15} /></button>
      </div>
      <div className="flex max-h-48 flex-col gap-1 overflow-y-auto">
        {items === null && <div className="h-9 animate-pulse rounded-xl bg-surface-2" />}
        {items?.map((r) => (
          <div key={r.id} className="group flex items-start gap-1">
            <button onClick={() => onPick(r.body)} className="flex-1 rounded-xl bg-surface-2 px-3 py-2 text-left text-sm hover:bg-line">{r.body}</button>
            <button onClick={() => void remove(r.id)} aria-label={tx("Borrar respuesta")} className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-subtle hover:text-red-600"><Trash2 size={15} /></button>
          </div>
        ))}
        {items?.length === 0 && suggestions.map((s) => (
          <button key={s} onClick={() => { onPick(s); void save(s); }}
            className="rounded-xl border border-dashed border-line px-3 py-2 text-left text-sm text-muted hover:border-brand-300 hover:text-fg">{s}</button>
        ))}
      </div>
      {canSaveDraft && (
        <button onClick={() => void save(draft)} className="mt-1.5 inline-flex items-center gap-1 text-xs font-semibold text-brand-600 dark:text-brand-300">
          <Plus size={13} /> {tx("Guardar lo que estás escribiendo como respuesta rápida")}
        </button>
      )}
      {error && <p role="alert" className="mt-1 text-xs text-red-600">{error}</p>}
    </div>
  );
}
