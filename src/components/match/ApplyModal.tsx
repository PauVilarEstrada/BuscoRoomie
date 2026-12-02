import { tx } from "../../lib/tx";
import { useRef, useState } from "react";
import { FileText, Paperclip } from "lucide-react";
import Modal from "../ui/Modal";
import Button from "../ui/Button";
import { inputClass } from "../ui/forms";
import DatePicker from "../ui/DatePicker";
import { applyToRoom } from "../../services/applicationService";

/** Solicitud formal de una habitación (mensaje + fecha + documentación opcional). */
export default function ApplyModal({ providerId, onClose }: { providerId: string | null; onClose: () => void }) {
  const [message, setMessage] = useState("");
  const [moveIn, setMoveIn] = useState("");
  const [doc, setDoc] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  async function submit() {
    if (!providerId) return;
    setBusy(true);
    try {
      await applyToRoom(providerId, message, moveIn, doc ?? undefined);
      setDone(true);
      setTimeout(() => { setDone(false); setMessage(""); setMoveIn(""); setDoc(null); onClose(); }, 1500);
    } finally { setBusy(false); }
  }

  return (
    <Modal open={providerId !== null} onClose={onClose}>
      {done ? (
        <div className="py-4 text-center">
          <div className="mb-2 text-4xl">✅</div>
          <p className="font-semibold">{tx("Solicitud enviada")}</p>
          <p className="mt-1 text-sm text-muted">{tx("El anunciante la revisará y te responderá.")}</p>
        </div>
      ) : (
        <>
          <h2 className="flex items-center gap-2 text-lg font-bold"><FileText size={18} /> {tx("Solicitar habitación")}</h2>
          <p className="mt-1 text-sm text-muted">
            {tx("Preséntate formalmente. Puedes adjuntar documentación (nómina, aval…) de forma privada.")}
          </p>
          <div className="mt-4 flex flex-col gap-3">
            <textarea rows={3} maxLength={500} value={message} onChange={(e) => setMessage(e.target.value)}
              placeholder={tx("Cuéntale por qué encajas y tu situación (máx. 500)")} className={inputClass} />
            <label className="text-sm font-medium">{tx("Fecha de entrada deseada")}
              <div className="mt-1"><DatePicker value={moveIn} onChange={(v) => setMoveIn(v)} /></div>
            </label>
            <button onClick={() => fileRef.current?.click()}
              className="inline-flex items-center gap-2 self-start rounded-xl border border-line px-3 py-2 text-sm font-medium text-zinc-600">
              <Paperclip size={16} /> {doc ? doc.name : tx("Adjuntar documentación (opcional)")}
            </button>
            <input ref={fileRef} type="file" accept="image/*,application/pdf" hidden onChange={(e) => setDoc(e.target.files?.[0] ?? null)} />
          </div>
          <div className="mt-5 flex gap-3">
            <Button variant="secondary" className="flex-1" onClick={onClose}>{tx("Cancelar")}</Button>
            <Button className="flex-1" disabled={busy} onClick={submit}>{busy ? tx("Enviando…") : tx("Enviar solicitud")}</Button>
          </div>
        </>
      )}
    </Modal>
  );
}
