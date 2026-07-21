import { useRef, useState } from "react";
import { ShieldCheck, Upload } from "lucide-react";
import Button from "../ui/Button";
import { requestIdVerification } from "../../services/profileService";
import { useProfileStore } from "../../stores/profileStore";

const cardClass = "rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900";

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
        status === "verified" ? "bg-emerald-50 text-emerald-500 dark:bg-emerald-500/10" : "bg-zinc-100 text-zinc-500 dark:bg-zinc-800"
      }`}>
        <ShieldCheck size={22} />
      </span>
      <div className="flex-1">
        <h2 className="text-sm font-semibold">Verificación de identidad</h2>
        <p className="text-sm text-zinc-500 dark:text-zinc-400">
          {status === "verified" ? "Identidad verificada ✓ — insignia máxima desbloqueada."
            : status === "pending" ? "En revisión. Te avisaremos cuando esté lista."
            : status === "rejected" ? "No se pudo verificar. Vuelve a subir un documento claro."
            : "Sube tu DNI/pasaporte (privado) para la insignia verde de máxima confianza."}
        </p>
      </div>
      {status !== "verified" && status !== "pending" && (
        <Button variant="secondary" disabled={busy} onClick={() => fileRef.current?.click()}>
          <Upload size={16} /> Subir
        </Button>
      )}
      <input ref={fileRef} type="file" accept="image/*,application/pdf" hidden
        onChange={(e) => { void upload(e.target.files?.[0]); e.target.value = ""; }} />
    </section>
  );
}
