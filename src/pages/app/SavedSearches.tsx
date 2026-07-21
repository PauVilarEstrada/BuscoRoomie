import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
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
    if (f.maxPrice) parts.push(`hasta ${f.maxPrice} €`);
    if (f.priceMax) parts.push(`hasta ${f.priceMax} €`);
    return parts.join(" · ") || "todos los perfiles";
  };

  return (
    <div className="flex flex-col gap-4">
      <Link to="/app/settings" className="inline-flex items-center gap-1.5 text-sm text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100">
        <ArrowLeft size={16} /> Configuración
      </Link>
      <div>
        <h1 className="text-2xl font-bold">Búsquedas guardadas</h1>
        <p className="text-sm text-zinc-500 dark:text-zinc-400">
          Te avisamos con una notificación cuando se publica una habitación que encaja con tu búsqueda.
        </p>
      </div>

      {loading ? (
        <div className="grid min-h-[30vh] place-items-center"><div className="h-8 w-8 animate-spin rounded-full border-2 border-brand-500 border-t-transparent" /></div>
      ) : items.length === 0 ? (
        <div className="flex min-h-[40vh] flex-col items-center justify-center gap-3 text-center">
          <Search size={40} className="text-zinc-300 dark:text-zinc-700" />
          <p className="max-w-xs text-sm text-zinc-500 dark:text-zinc-400">
            Guarda una búsqueda desde Explorar o el Mapa (botón "Guardar búsqueda") y recibe alertas de nuevos anuncios.
          </p>
        </div>
      ) : (
        <ul className="flex flex-col gap-2">
          {items.map((s) => (
            <li key={s.id} className="flex items-center gap-3 rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{s.name}</p>
                <p className="truncate text-sm text-zinc-500 dark:text-zinc-400">{describe(s.filters)}</p>
              </div>
              <button onClick={() => flip(s)} aria-label="Alertas"
                className={`grid h-9 w-9 place-items-center rounded-full ${s.alerts ? "text-brand-500" : "text-zinc-400"}`}>
                {s.alerts ? <BellRing size={18} /> : <BellOff size={18} />}
              </button>
              <button onClick={() => remove(s.id)} aria-label="Borrar"
                className="grid h-9 w-9 place-items-center rounded-full text-zinc-400 hover:text-red-500">
                <Trash2 size={18} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
