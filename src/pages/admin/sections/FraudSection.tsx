import { useEffect, useState } from "react";
import { Link } from "react-router";
import { Check, Copy, TrendingDown } from "lucide-react";
import Button from "../../../components/ui/Button";
import { card, Empty, when } from "../../../components/admin/AdminUi";
import {
  getPhotoFlags, getPriceAnomalies, reviewPhotoFlag, type PhotoFlag, type PriceAnomaly,
} from "../../../services/adminService";

const PERCENT = 100;

/** Antifraude: fotos copiadas entre cuentas y precios sospechosamente bajos. */
export default function FraudSection() {
  const [flags, setFlags] = useState<{ base: string; flags: PhotoFlag[] } | null>(null);
  const [prices, setPrices] = useState<PriceAnomaly[] | null>(null);

  useEffect(() => {
    void (async () => {
      const [f, p] = await Promise.all([getPhotoFlags().catch(() => ({ base: "", flags: [] })), getPriceAnomalies().catch(() => [])]);
      setFlags(f);
      setPrices(p);
    })();
  }, []);

  async function dismiss(f: PhotoFlag) {
    setFlags((cur) => cur && { ...cur, flags: cur.flags.filter((x) => !(x.photo_id === f.photo_id && x.match_id === f.match_id)) });
    await reviewPhotoFlag(f.photo_id, f.match_id).catch(() => undefined);
  }

  return (
    <div className="flex flex-col gap-6">
      <section>
        <h2 className="mb-1 flex items-center gap-2 text-lg font-bold"><Copy size={18} /> Fotos repetidas entre cuentas</h2>
        <p className="mb-3 text-sm text-muted">Huella perceptual casi idéntica. La cuenta más reciente suele ser la que ha copiado las fotos.</p>
        {flags === null && <div className={`${card} h-24 animate-pulse`} />}
        {flags?.flags.length === 0 && <Empty>No hay fotos repetidas pendientes de revisar.</Empty>}
        <div className="grid gap-3 lg:grid-cols-2">
          {flags?.flags.map((f) => (
            <article key={`${f.photo_id}-${f.match_id}`} className={card}>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { path: f.photo_path, id: f.photo_owner, name: f.photo_owner_name, since: f.photo_owner_since, label: "Nueva" },
                  { path: f.match_path, id: f.match_owner, name: f.match_owner_name, since: f.match_owner_since, label: "Existente" },
                ].map((x) => (
                  <div key={x.label}>
                    <img src={`${flags.base}${x.path}`} alt="" className="aspect-square w-full rounded-xl object-cover" loading="lazy" />
                    <p className="mt-1 text-xs text-subtle">{x.label}</p>
                    <Link to={`/u/${x.id}`} className="text-sm font-semibold hover:underline">{x.name}</Link>
                    <p className="text-xs text-muted">Alta: {when(x.since)}</p>
                  </div>
                ))}
              </div>
              <div className="mt-3 flex items-center justify-between">
                <span className="text-xs text-muted">Diferencia: {f.distance}/64 bits</span>
                <Button size="sm" variant="secondary" onClick={() => void dismiss(f)}><Check size={15} /> Revisado</Button>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section>
        <h2 className="mb-1 flex items-center gap-2 text-lg font-bold"><TrendingDown size={18} /> Precios anómalos</h2>
        <p className="mb-3 text-sm text-muted">Anuncios por debajo del 60 % de la media de su ciudad (con al menos 5 anuncios para comparar).</p>
        {prices === null && <div className={`${card} h-24 animate-pulse`} />}
        {prices?.length === 0 && <Empty>No hay anuncios con precio anómalo.</Empty>}
        {prices && prices.length > 0 && (
          <div className={`${card} overflow-x-auto p-0`}>
            <table className="w-full text-left text-sm">
              <thead className="text-xs text-subtle"><tr><th className="p-3">Anunciante</th><th className="p-3">Zona</th><th className="p-3">Precio</th><th className="p-3">Media</th><th className="p-3">Alta</th></tr></thead>
              <tbody>
                {prices.map((p) => (
                  <tr key={p.profile_id} className="border-t border-line">
                    <td className="p-3"><Link to={`/u/${p.profile_id}`} className="font-semibold hover:underline">{p.name}</Link></td>
                    <td className="p-3">{p.flat_location}</td>
                    <td className="p-3 font-semibold text-red-600">{p.price} € <span className="text-xs font-normal">({Math.round((p.price / p.avg_price) * PERCENT)} %)</span></td>
                    <td className="p-3">{p.avg_price} € · {p.samples}</td>
                    <td className="p-3 whitespace-nowrap">{when(p.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
