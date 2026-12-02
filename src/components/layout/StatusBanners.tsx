import { tx } from "../../lib/tx";
import { useEffect, useState } from "react";
import { CirclePause, Home } from "lucide-react";
import Button from "../ui/Button";
import { confirmListing, getListingStatus, pauseProfile, type ListingStatus } from "../../services/listingService";
import { foundRoomie } from "../../services/roomsService";
import { useProfileStore } from "../../stores/profileStore";

const dateEs = (iso: string) => new Date(iso).toLocaleDateString("es-ES", { day: "numeric", month: "long" });

/**
 * Avisos que requieren una acción del usuario: perfil en pausa y
 * confirmación periódica de que la habitación sigue disponible.
 */
export default function StatusBanners() {
  const { profile, refresh } = useProfileStore();
  const [listing, setListing] = useState<ListingStatus | null>(null);
  const [busy, setBusy] = useState(false);
  const provider = profile?.role === "room_provider";

  useEffect(() => {
    if (!provider) return;
    void (async () => setListing(await getListingStatus()))();
  }, [provider, profile?.id]);

  async function run(fn: () => Promise<unknown>) {
    setBusy(true);
    try {
      await fn();
      await refresh();
      setListing(provider ? await getListingStatus() : null);
    } finally {
      setBusy(false);
    }
  }

  const paused = Boolean(profile?.paused_at) && (!profile?.paused_until || new Date(profile.paused_until) > new Date());
  const asking = listing?.available && listing.confirm_requested_at;
  const expired = listing && !listing.available && listing.hidden_reason === "expired";
  if (!paused && !asking && !expired) return null;

  return (
    <div className="mb-4 flex flex-col gap-2">
      {paused && (
        <div role="status" className="card flex flex-wrap items-center gap-3 border-amber-200 bg-amber-50 p-4 dark:border-amber-500/30 dark:bg-amber-500/10">
          <CirclePause size={20} className="shrink-0 text-amber-600" />
          <p className="min-w-0 flex-1 text-sm">
            <b>{tx("Tu perfil está en pausa.")}</b> {tx("Nadie te ve en RoomMatch ni en Explorar")}
            {profile?.paused_until ? tx(" hasta el {{v0}}", { v0: dateEs(profile.paused_until) }) : ""}.
          </p>
          <Button size="sm" loading={busy} onClick={() => void run(() => pauseProfile(false))}>{tx("Reactivar")}</Button>
        </div>
      )}
      {asking && (
        <div role="status" className="card flex flex-wrap items-center gap-3 border-brand-200 bg-brand-50 p-4 dark:border-brand-500/30 dark:bg-brand-500/10">
          <Home size={20} className="shrink-0 text-brand-600 dark:text-brand-300" />
          <p className="min-w-0 flex-1 text-sm">
            <b>{tx("¿Tu habitación sigue disponible?")}</b> {tx("Confírmalo para que el anuncio siga visible")}
            {listing?.expires_at ? tx(" (se ocultará el {{v0}})", { v0: dateEs(listing.expires_at) }) : ""}.
          </p>
          <div className="flex gap-2">
            <Button size="sm" loading={busy} onClick={() => void run(confirmListing)}>{tx("Sí, sigue disponible")}</Button>
            <Button size="sm" variant="outline" disabled={busy} onClick={() => void run(() => foundRoomie())}>{tx("Ya no")}</Button>
          </div>
        </div>
      )}
      {expired && (
        <div role="status" className="card flex flex-wrap items-center gap-3 p-4">
          <Home size={20} className="shrink-0 text-muted" />
          <p className="min-w-0 flex-1 text-sm"><b>{tx("Tu anuncio está oculto")}</b> {tx("porque no confirmaste que seguía disponible.")}</p>
          <Button size="sm" loading={busy} onClick={() => void run(confirmListing)}>{tx("Volver a publicar")}</Button>
        </div>
      )}
    </div>
  );
}
