import { tx } from "../../lib/tx";
import { useEffect, useState } from "react";
import { Link } from "react-router";
import { ArrowLeft, BellRing, BellOff, Trash2, Search } from "lucide-react";
import { listSavedSearches, toggleAlerts, deleteSearch, type SavedSearch } from "../../services/savedSearchService";

export default function SavedSearches() {
  const [items, setItems] = useState<SavedSearch[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => { listSavedSearches().then(setItems).finally(() => setLoading(false)); }, []);

  async function flip(s: SavedSearch) {
    setItems((xs) => xs.map((x) => (x.id === s.id ? { ...x, alerts: !x.alerts } : x)));
    await toggleAlerts(s.id, !s.alerts);
  }
  async function remove(id: string) {
    setItems((xs) => xs.filter((x) => x.id !== id));
    await deleteSearch(id);
  }

  const describe = (f: Record<string, unknown>) => {
    const parts: string[] = [];
    if (f.zone) parts.push(`zona: ${f.zone}`);
    if (f.maxPrice) parts.push(tx("hasta {{v0}} €", { v0: f.maxPrice }));
    if (f.priceMax) parts.push(tx("hasta {{v0}} €", { v0: f.priceMax }));
    return parts.join(" · ") || tx("todos los perfiles");
  };

  return (
    <div className="flex flex-col gap-4">
      <Link to="/app/settings?tab=avisos" className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-fg">
        <ArrowLeft size={16} /> {tx("Configuración")}
      </Link>
      <div>
        <h1 className="text-2xl font-bold">{tx("Búsquedas guardadas")}</h1>
        <p className="text-sm text-muted">
          {tx("Te avisamos con una notificación cuando se publica una habitación que encaja con tu búsqueda.")}
        </p>
      </div>

      {loading ? (
        <div className="grid min-h-[30vh] place-items-center"><div className="h-8 w-8 animate-spin rounded-full border-2 border-brand-500 border-t-transparent" /></div>
      ) : items.length === 0 ? (
        <div className="flex min-h-[40vh] flex-col items-center justify-center gap-3 text-center">
          <Search size={40} className="text-subtle" />
          <p className="max-w-xs text-sm text-muted">
            {tx("Guarda una búsqueda desde Explorar o el Mapa (botón \"Guardar búsqueda\") y recibe alertas de nuevos anuncios.")}
          </p>
        </div>
      ) : (
        <ul className="flex flex-col gap-2">
          {items.map((s) => (
            <li key={s.id} className="flex items-center gap-3 rounded-2xl border border-line bg-surface p-4">
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{s.name}</p>
                <p className="truncate text-sm text-muted">{describe(s.filters)}</p>
              </div>
              <button onClick={() => flip(s)} aria-label={tx("Alertas")}
                className={`grid h-9 w-9 place-items-center rounded-full ${s.alerts ? "text-brand-500 dark:text-brand-300" : "text-subtle"}`}>
                {s.alerts ? <BellRing size={18} /> : <BellOff size={18} />}
              </button>
              <button onClick={() => remove(s.id)} aria-label={tx("Borrar")}
                className="grid h-9 w-9 place-items-center rounded-full text-subtle hover:text-red-500">
                <Trash2 size={18} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
