import { tx } from "../../lib/tx";
import { Bike, Footprints, TrainFront } from "lucide-react";
import { estimateCommute } from "../../lib/universities";
import type { Profile } from "../../types/db";

/** Trayecto aproximado desde el piso hasta tu destino habitual. */
export default function CommuteInfo({ me, lat, lng }: { me?: Profile | null; lat?: number | null; lng?: number | null }) {
  if (!me?.commute_lat || !me.commute_lng || lat == null || lng == null) return null;
  const e = estimateCommute({ lat, lng }, { lat: me.commute_lat, lng: me.commute_lng });
  return (
    <div className="mt-2 rounded-xl bg-surface-2 px-3 py-2 text-xs">
      <p className="mb-1 font-semibold text-muted">{tx("Hasta")}{" "}{me.commute_label ?? tx("tu destino")} (aprox.)</p>
      <p className="flex flex-wrap gap-x-3 gap-y-1 text-fg">
        <span className="inline-flex items-center gap-1"><TrainFront size={14} /> {e.transitMin} min</span>
        <span className="inline-flex items-center gap-1"><Bike size={14} /> {e.bikeMin} min</span>
        {e.walkMin && <span className="inline-flex items-center gap-1"><Footprints size={14} /> {e.walkMin} min</span>}
        <span className="text-subtle">· {e.km} km</span>
      </p>
    </div>
  );
}
