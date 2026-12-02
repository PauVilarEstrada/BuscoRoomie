import { tx } from "../../lib/tx";
import { useState } from "react";
import { CirclePause } from "lucide-react";
import Button from "../ui/Button";
import { Field, TextInput } from "../ui/forms";
import { pauseProfile } from "../../services/listingService";
import { useProfileStore } from "../../stores/profileStore";

const DAY_MS = 86_400_000;
const isoDay = (d: Date) => d.toISOString().slice(0, 10);

/** Modo pausa / vacaciones: deja de aparecer sin borrar nada. */
export default function PauseSettings() {
  const { profile, refresh } = useProfileStore();
  const [until, setUntil] = useState("");
  const [busy, setBusy] = useState(false);
  const paused = Boolean(profile?.paused_at) && (!profile?.paused_until || new Date(profile.paused_until) > new Date());

  async function toggle(next: boolean) {
    setBusy(true);
    try {
      await pauseProfile(next, next && until ? until : null);
      await refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card p-5">
      <div className="flex items-start gap-3">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-surface-2 text-muted"><CirclePause size={22} /></span>
        <div className="flex-1">
          <h2 className="text-base font-semibold">{tx("Pausar mi perfil")}</h2>
          <p className="text-sm text-muted">
            {tx("Desapareces de RoomMatch, Explorar y el mapa, pero conservas tus chats y matches. Ideal si ya has encontrado algo o te vas de vacaciones.")}
          </p>
        </div>
      </div>
      {paused ? (
        <Button className="mt-4 w-full sm:w-auto" loading={busy} onClick={() => void toggle(false)}>{tx("Reactivar mi perfil")}</Button>
      ) : (
        <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end">
          <Field label={tx("Reactivar automáticamente el (opcional)")}>
            <TextInput type="date" min={isoDay(new Date(Date.now() + DAY_MS))} value={until} onChange={(e) => setUntil(e.target.value)} />
          </Field>
          <Button variant="outline" loading={busy} onClick={() => void toggle(true)}>{tx("Pausar")}</Button>
        </div>
      )}
    </section>
  );
}
