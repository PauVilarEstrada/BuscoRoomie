import { tx } from "../../lib/tx";
import { useMemo, useState } from "react";
import { LocateFixed, Navigation } from "lucide-react";
import Button from "../ui/Button";
import { Field, Select } from "../ui/forms";
import { api } from "../../lib/api";
import { metroOf, METROS } from "../../lib/cities";
import { UNIVERSITIES, universityLabel } from "../../lib/universities";
import { useProfileStore } from "../../stores/profileStore";

const GEO_TIMEOUT_MS = 10_000;

/**
 * Destino habitual (universidad, trabajo…) para ver en cada anuncio cuánto
 * tardarías. Es privado: nadie más lo ve. El cálculo se hace en tu navegador.
 */
export default function CommuteSettings() {
  const { profile, refresh } = useProfileStore();
  const [uni, setUni] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const metro = metroOf(profile?.location);
  const groups = useMemo(
    () => [...METROS].sort((a, b) => Number(b.id === metro?.id) - Number(a.id === metro?.id))
      .map((m) => ({ metro: m, items: UNIVERSITIES.filter((u) => u.city === m.id) })),
    [metro?.id],
  );

  async function save(label: string | null, lat: number | null, lng: number | null) {
    setBusy(true);
    setMsg(null);
    try {
      await api.put("/profile/commute", { label, lat, lng });
      await refresh();
      setMsg(label ? tx("Guardado. Verás el trayecto en cada anuncio.") : tx("Destino eliminado."));
    } finally {
      setBusy(false);
    }
  }

  function useHere() {
    if (!navigator.geolocation) {
      setMsg(tx("Tu navegador no permite obtener la ubicación."));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => void save(tx("Mi ubicación guardada"), pos.coords.latitude, pos.coords.longitude),
      () => setMsg(tx("No se pudo obtener tu ubicación.")),
      { enableHighAccuracy: false, timeout: GEO_TIMEOUT_MS },
    );
  }

  return (
    <section className="card p-5">
      <div className="flex items-start gap-3">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-500/10 dark:text-brand-300"><Navigation size={22} /></span>
        <div className="flex-1">
          <h2 className="text-base font-semibold">{tx("¿A dónde vas cada día?")}</h2>
          <p className="text-sm text-muted">
            {tx("Elige tu universidad o guarda tu ubicación (por ejemplo, desde el trabajo) y verás en cada anuncio un tiempo aproximado de trayecto. Solo lo ves tú.")}
          </p>
        </div>
      </div>
      {profile?.commute_label && (
        <p className="mt-3 flex items-center justify-between gap-2 rounded-xl bg-surface-2 px-3 py-2 text-sm">
          <span>Destino: <b>{profile.commute_label}</b></span>
          <button onClick={() => void save(null, null, null)} className="text-xs font-semibold text-red-600">{tx("Quitar")}</button>
        </p>
      )}
      <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-end">
        <Field label={tx("Universidad")}>
          <Select value={uni} onChange={(e) => setUni(e.target.value)}>
            <option value="">{tx("Elige un campus…")}</option>
            {groups.map((g) => (
              <optgroup key={g.metro.id} label={g.metro.name}>
                {g.items.map((u) => <option key={u.id} value={u.id}>{universityLabel(u)}</option>)}
              </optgroup>
            ))}
          </Select>
        </Field>
        <Button disabled={!uni} loading={busy} onClick={() => {
          const u = UNIVERSITIES.find((x) => x.id === uni);
          if (u) void save(universityLabel(u), u.lat, u.lng);
        }}>{tx("Guardar")}</Button>
      </div>
      <button onClick={useHere} disabled={busy} className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-brand-600 dark:text-brand-300">
        <LocateFixed size={15} /> {tx("Usar mi ubicación actual como destino")}
      </button>
      {msg && <p role="status" className="mt-2 text-sm text-muted">{msg}</p>}
    </section>
  );
}
