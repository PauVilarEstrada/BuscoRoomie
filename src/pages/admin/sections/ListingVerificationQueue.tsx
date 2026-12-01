import { useEffect, useState } from "react";
import { Check, Home, MapPin, Video, X } from "lucide-react";
import Button from "../../../components/ui/Button";
import { card, Empty, when } from "../../../components/admin/AdminUi";
import { getListingVerifications, reviewListingVerification, type ListingVerificationRequest } from "../../../services/adminService";

const NEAR_M = 300;

/** Cola de verificación de pisos: foto geolocalizada o petición de videollamada. */
export default function ListingVerificationQueue() {
  const [rows, setRows] = useState<ListingVerificationRequest[] | null>(null);
  useEffect(() => {
    void (async () => setRows(await getListingVerifications().catch(() => [])))();
  }, []);

  async function decide(id: string, approve: boolean) {
    const note = approve ? "" : (window.prompt("Motivo del rechazo (lo verá el anunciante):") ?? "");
    setRows((xs) => xs?.filter((x) => x.id !== id) ?? null);
    await reviewListingVerification(id, approve, note).catch(() => undefined);
  }

  return (
    <section className="mt-6">
      <h2 className="mb-3 flex items-center gap-2 text-lg font-bold"><Home size={18} /> Pisos pendientes de verificar</h2>
      {rows === null && <div className={`${card} h-20 animate-pulse`} />}
      {rows?.length === 0 && <Empty>No hay pisos pendientes.</Empty>}
      <div className="grid gap-3 sm:grid-cols-2">
        {rows?.map((r) => {
          const near = r.distance_m !== null && r.distance_m <= NEAR_M;
          return (
            <article key={r.id} className={`${card} flex flex-col gap-3`}>
              {r.photo_url
                ? <a href={r.photo_url} target="_blank" rel="noreferrer"><img src={r.photo_url} alt="Foto de verificación" className="aspect-video w-full rounded-xl object-cover" /></a>
                : <div className="grid aspect-video place-items-center rounded-xl bg-surface-2 text-muted"><Video size={28} /><span className="text-sm">Pide videollamada</span></div>}
              <div className="text-sm">
                <p className="font-semibold">{r.name} <span className="font-normal text-subtle">· {r.email}</span></p>
                <p className="text-muted">{r.flat_location ?? "Sin dirección"} · {when(r.created_at)}</p>
                {r.method === "photos" && (
                  <p className={`mt-1 inline-flex items-center gap-1 text-xs font-semibold ${near ? "text-emerald-600" : "text-amber-600"}`}>
                    <MapPin size={13} /> {r.distance_m === null ? "Sin ubicación del anuncio" : `A ${r.distance_m} m de la dirección`}
                  </p>
                )}
                {r.note && <p className="mt-1 text-muted">“{r.note}”</p>}
              </div>
              <div className="flex gap-2">
                <Button size="sm" className="flex-1" onClick={() => void decide(r.id, true)}><Check size={15} /> Verificar</Button>
                <Button size="sm" variant="secondary" className="flex-1" onClick={() => void decide(r.id, false)}><X size={15} /> Rechazar</Button>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
