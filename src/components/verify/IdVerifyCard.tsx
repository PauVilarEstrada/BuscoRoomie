import { tx } from "../../lib/tx";
import { useRef, useState } from "react";
import { ShieldCheck, Upload } from "lucide-react";
import Button from "../ui/Button";
import { requestIdVerification } from "../../services/profileService";
import { useProfileStore } from "../../stores/profileStore";

const cardClass = "rounded-2xl border border-line bg-surface p-5";

/** Verificación de identidad (DNI): sube el documento; un admin lo revisa. */
export default function IdVerifyCard() {
  const { profile, refresh } = useProfileStore();
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const status = profile?.id_status ?? "none";

  async function upload(file?: File) {
    if (!file) return;
    setBusy(true);
    try { await requestIdVerification(file); await refresh(); } finally { setBusy(false); }
  }

  return (
    <section className={`${cardClass} flex items-center gap-3`}>
      <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl ${
        status === "verified" ? "bg-emerald-50 text-emerald-500 dark:bg-emerald-500/10" : "bg-surface-2 text-muted"
      }`}>
        <ShieldCheck size={22} />
      </span>
      <div className="flex-1">
        <h2 className="text-sm font-semibold">{tx("Verificación de identidad")}</h2>
        <p className="text-sm text-muted">
          {status === "verified" ? tx("Identidad verificada ✓ — insignia máxima desbloqueada.")
            : status === "pending" ? tx("En revisión. Te avisaremos cuando esté lista.")
            : status === "rejected" ? tx("No se pudo verificar. Vuelve a subir un documento claro.")
            : tx("Sube tu DNI/pasaporte (privado) para la insignia verde de máxima confianza.")}
        </p>
      </div>
      {status !== "verified" && status !== "pending" && (
        <Button variant="secondary" disabled={busy} onClick={() => fileRef.current?.click()}>
          <Upload size={16} /> {tx("Subir")}
        </Button>
      )}
      <input ref={fileRef} type="file" accept="image/*,application/pdf" hidden
        onChange={(e) => { void upload(e.target.files?.[0]); e.target.value = ""; }} />
    </section>
  );
}
