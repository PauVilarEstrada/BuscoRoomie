import { tx } from "../../lib/tx";
import { useEffect, useState } from "react";
import { Clock } from "lucide-react";
import { getResponseTime } from "../../services/extrasService";

/** "Responde en ~X h" (se calcula bajo demanda para no cargar cada tarjeta). */
export default function ResponseTime({ userId }: { userId: string }) {
  const [h, setH] = useState<number | null | undefined>(undefined);
  useEffect(() => { getResponseTime(userId).then(setH); }, [userId]);

  if (h === undefined) return null;
  const text = h == null ? tx("Aún sin datos de respuesta")
    : h < 1 ? tx("Suele responder en menos de 1 h")
    : h < 24 ? tx("Suele responder en ~{{v0}} h", { v0: Math.round(h) })
    : tx("Suele responder en ~{{v0}} día(s)", { v0: Math.round(h / 24) });
  return (
    <span className="inline-flex items-center gap-1 text-xs text-muted">
      <Clock size={12} /> {text}
    </span>
  );
}
