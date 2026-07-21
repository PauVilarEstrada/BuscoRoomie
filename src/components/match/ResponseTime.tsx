import { useEffect, useState } from "react";
import { Clock } from "lucide-react";
import { getResponseTime } from "../../services/extrasService";

/** "Responde en ~X h" (se calcula bajo demanda para no cargar cada tarjeta). */
export default function ResponseTime({ userId }: { userId: string }) {
  const [h, setH] = useState<number | null | undefined>(undefined);
  useEffect(() => { getResponseTime(userId).then(setH); }, [userId]);

  if (h === undefined) return null;
  const text = h == null ? "Aún sin datos de respuesta"
    : h < 1 ? "Suele responder en menos de 1 h"
    : h < 24 ? `Suele responder en ~${Math.round(h)} h`
    : `Suele responder en ~${Math.round(h / 24)} día(s)`;
  return (
    <span className="inline-flex items-center gap-1 text-xs text-zinc-500 dark:text-zinc-400">
      <Clock size={12} /> {text}
    </span>
  );
}
