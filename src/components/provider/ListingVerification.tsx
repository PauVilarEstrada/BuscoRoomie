import { tx } from "../../lib/tx";
import { useEffect, useRef, useState } from "react";
import { BadgeCheck, Camera, Loader2, Video } from "lucide-react";
import Button from "../ui/Button";
import { api, ApiError, upload } from "../../lib/api";

interface Request {
  id: string;
  method: "photos" | "video";
  status: "pending" | "approved" | "rejected";
  distance_m: number | null;
  admin_note: string | null;
  created_at: string;
}

const GEO_TIMEOUT_MS = 15_000;
const NEAR_M = 300;

function currentPosition(): Promise<GeolocationPosition> {
  return new Promise((resolve, reject) =>
    navigator.geolocation.getCurrentPosition(resolve, reject, { enableHighAccuracy: true, timeout: GEO_TIMEOUT_MS }),
  );
}

/**
 * Verificación del piso: una foto hecha desde la app estando en el piso (con
 * la ubicación del momento) o una videollamada con el equipo. Da la insignia
 * "Piso verificado", que genera más confianza y más solicitudes.
 */
export default function ListingVerification() {
  const [requests, setRequests] = useState<Request[]>([]);
  const [busy, setBusy] = useState<"photo" | "video" | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const camera = useRef<HTMLInputElement>(null);

  const load = async () => {
    const res = await api.get<{ requests: Request[] }>("/listing-verification").catch(() => ({ requests: [] }));
    setRequests(res.requests);
  };

  useEffect(() => {
    void load();
  }, []);

  async function sendPhoto(file: File) {
    setBusy("photo");
    setMessage(null);
    try {
      const pos = await currentPosition();
      const res = await upload<{ distance: number | null }>("/listing-verification", file, { lat: pos.coords.latitude, lng: pos.coords.longitude }, file.name);
      setMessage(res.distance !== null && res.distance > NEAR_M
        ? tx("Recibido. Parece que estás a {{v0}} m de la dirección del anuncio: lo revisaremos con más detalle.", { v0: res.distance })
        : tx("¡Recibido! Lo revisaremos en menos de 48 h."));
      await load();
    } catch (err) {
      setMessage(err instanceof ApiError ? err.message : tx("Necesitamos tu ubicación para comprobar que estás en el piso. Actívala e inténtalo de nuevo."));
    } finally {
      setBusy(null);
    }
  }

  async function requestVideo() {
    setBusy("video");
    try {
      await api.post("/listing-verification", { method: "video", note: "" });
      setMessage(tx("Solicitud enviada. Te escribiremos para acordar una videollamada de 5 minutos."));
      await load();
    } finally {
      setBusy(null);
    }
  }

  const pending = requests.find((r) => r.status === "pending");
  const lastRejected = requests.find((r) => r.status === "rejected");

  return (
    <section className="card p-5">
      <h2 className="flex items-center gap-2 font-semibold"><BadgeCheck size={18} className="text-emerald-500" /> {tx("Verifica tu piso")}</h2>
      <p className="mt-1 text-sm text-muted">{tx("Los anuncios verificados reciben más confianza y más solicitudes. Elige una opción:")}</p>

      {pending ? (
        <p className="mt-4 flex items-center gap-2 rounded-xl bg-amber-50 px-3 py-2.5 text-sm text-amber-900 dark:bg-amber-500/10 dark:text-amber-200">
          <Loader2 size={16} className="animate-spin" /> {tx("Verificación en revisión (")}{pending.method === "photos" ? "foto" : "videollamada"}).
        </p>
      ) : (
        <div className="mt-4 grid gap-2 sm:grid-cols-2">
          <Button variant="outline" onClick={() => camera.current?.click()} loading={busy === "photo"}><Camera size={17} /> {tx("Foto desde el piso")}</Button>
          <Button variant="outline" onClick={() => void requestVideo()} loading={busy === "video"}><Video size={17} /> {tx("Pedir videollamada")}</Button>
          <input
            ref={camera}
            type="file"
            accept="image/*"
            capture="environment"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void sendPhoto(f);
              if (camera.current) camera.current.value = "";
            }}
          />
        </div>
      )}
      {lastRejected?.admin_note && !pending && <p className="mt-3 text-sm text-red-600">{tx("Última revisión:")}{" "}{lastRejected.admin_note}</p>}
      {message && <p className="mt-3 text-sm text-muted">{message}</p>}
      <p className="mt-3 text-xs text-subtle">{tx("La foto solo la ve el equipo de Convivo y la ubicación se usa una vez para comprobar la dirección.")}</p>
    </section>
  );
}
