import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, GitCompare } from "lucide-react";
import { listFavorites } from "../../services/favoritesService";
import { photoUrl } from "../../services/profileService";
import { avatarPhoto } from "../../lib/avatar";
import { one } from "../../types/db";
import type { Profile } from "../../types/db";

/** Comparador de habitaciones guardadas (favoritos que ofrecen habitación). */
export default function Compare() {
  const [rooms, setRooms] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    listFavorites()
      .then((favs) => setRooms(favs.filter((p) => one(p.provider_profiles))))
      .finally(() => setLoading(false));
  }, []);

  const rowsDef: { label: string; get: (p: Profile) => string }[] = [
    { label: "Precio", get: (p) => { const v = one(p.provider_profiles); return v ? `${v.price} €/mes` : "—"; } },
    { label: "Gastos", get: (p) => { const v = one(p.provider_profiles); return v?.bills_included ? "Incluidos" : "Aparte"; } },
    { label: "Fianza", get: (p) => { const v = one(p.provider_profiles); return v ? (v.deposit_months === 0 ? "Sin" : `${v.deposit_months} mes(es)`) : "—"; } },
    { label: "m²", get: (p) => { const v = one(p.provider_profiles); return v?.area_m2 ? `${v.area_m2} m²` : "—"; } },
    { label: "Planta", get: (p) => one(p.provider_profiles)?.floor || "—" },
    { label: "Orientación", get: (p) => one(p.provider_profiles)?.orientation || "—" },
    { label: "Cert. energético", get: (p) => one(p.provider_profiles)?.energy_cert || "—" },
    { label: "Comunidad", get: (p) => { const v = one(p.provider_profiles); return v?.community_fees != null ? `${v.community_fees} €` : "—"; } },
    { label: "Ubicación", get: (p) => one(p.provider_profiles)?.flat_location || "—" },
    { label: "Baño propio", get: (p) => one(p.provider_profiles)?.room_has_bathroom ? "Sí" : "No" },
    { label: "Ascensor", get: (p) => one(p.provider_profiles)?.has_elevator ? "Sí" : "No" },
  ];

  return (
    <div className="flex flex-col gap-4">
      <Link to="/app/favorites" className="inline-flex items-center gap-1.5 text-sm text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100">
        <ArrowLeft size={16} /> Favoritos
      </Link>
      <h1 className="flex items-center gap-2 text-2xl font-bold"><GitCompare size={22} className="text-brand-500" /> Comparar habitaciones</h1>

      {loading ? (
        <div className="grid min-h-[30vh] place-items-center"><div className="h-8 w-8 animate-spin rounded-full border-2 border-brand-500 border-t-transparent" /></div>
      ) : rooms.length < 2 ? (
        <p className="py-16 text-center text-sm text-zinc-500 dark:text-zinc-400">
          Guarda al menos 2 habitaciones en favoritos para compararlas.
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[480px] border-collapse text-sm">
            <thead>
              <tr>
                <th className="w-28"></th>
                {rooms.map((p) => {
                  const ph = avatarPhoto(p.photos) ?? p.photos?.find((x) => x.kind === "flat");
                  return (
                    <th key={p.id} className="p-2 text-center">
                      <div className="mx-auto mb-1 h-16 w-16 overflow-hidden rounded-xl bg-zinc-200 dark:bg-zinc-800">
                        {ph ? <img src={photoUrl(ph.storage_path)} alt="" className="h-full w-full object-cover" /> : <div className="grid h-full place-items-center">🏠</div>}
                      </div>
                      <span className="text-xs font-semibold">{p.name}</span>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {rowsDef.map((r) => (
                <tr key={r.label} className="border-t border-zinc-100 dark:border-zinc-800">
                  <td className="py-2 pr-2 text-xs font-medium text-zinc-500">{r.label}</td>
                  {rooms.map((p) => <td key={p.id} className="p-2 text-center">{r.get(p)}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
