import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Eye, Heart, Flame } from "lucide-react";
import { getProviderStats, type ProviderStats } from "../../services/extrasService";

export default function ProviderStatsPage() {
  const [stats, setStats] = useState<ProviderStats | null>(null);
  useEffect(() => { getProviderStats().then(setStats); }, []);

  const cards = [
    { icon: Eye, label: "Visitas a tu anuncio", value: stats?.views, color: "text-sky-500 bg-sky-50 dark:bg-sky-500/10" },
    { icon: Heart, label: "Likes recibidos", value: stats?.likes, color: "text-brand-500 bg-brand-50 dark:bg-brand-500/10" },
    { icon: Flame, label: "Matches", value: stats?.matches, color: "text-amber-500 bg-amber-50 dark:bg-amber-500/10" },
  ];

  return (
    <div className="flex flex-col gap-4">
      <Link to="/app/settings" className="inline-flex items-center gap-1.5 text-sm text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100">
        <ArrowLeft size={16} /> Configuración
      </Link>
      <div>
        <h1 className="text-2xl font-bold">Estadísticas de tu anuncio</h1>
        <p className="text-sm text-zinc-500 dark:text-zinc-400">Cómo está funcionando tu habitación en BuscoRoomie.</p>
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {cards.map(({ icon: Icon, label, value, color }) => (
          <div key={label} className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
            <span className={`mb-3 grid h-10 w-10 place-items-center rounded-xl ${color}`}><Icon size={20} /></span>
            <p className="text-3xl font-extrabold">{value ?? "—"}</p>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">{label}</p>
          </div>
        ))}
      </div>
      <p className="text-sm text-zinc-500 dark:text-zinc-400">
        💡 Consejo: sube el vídeo del piso y completa la ficha (m², planta, orientación) para recibir más visitas y likes.
      </p>
    </div>
  );
}
