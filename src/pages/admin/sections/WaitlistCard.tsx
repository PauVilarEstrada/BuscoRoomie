import { useEffect, useState } from "react";
import { Hourglass, Send } from "lucide-react";
import Button from "../../../components/ui/Button";
import { card, Empty, when } from "../../../components/admin/AdminUi";
import { getWaitlist, notifyWaitlist, type WaitlistCity } from "../../../services/adminService";

/** Personas registradas fuera de las ciudades abiertas, por ciudad, con aviso de apertura. */
export default function WaitlistCard() {
  const [rows, setRows] = useState<WaitlistCity[] | null>(null);
  const [sending, setSending] = useState<string | null>(null);
  const load = async () => setRows(await getWaitlist().catch(() => []));
  useEffect(() => {
    void load();
  }, []);

  async function notify(c: WaitlistCity) {
    if (!window.confirm(`¿Avisar a ${c.waiting} personas de que Convivo ya está en ${c.city}? Hazlo solo cuando la ciudad esté abierta.`)) return;
    setSending(c.city_key);
    try {
      await notifyWaitlist(c.city_key);
      await load();
    } finally {
      setSending(null);
    }
  }

  return (
    <section className="mt-6">
      <h2 className="mb-1 flex items-center gap-2 text-lg font-bold"><Hourglass size={18} /> Lista de espera por ciudad</h2>
      <p className="mb-3 text-sm text-muted">Quién se ha registrado fuera de Barcelona, Madrid y Valencia. Útil para decidir la próxima ciudad.</p>
      {rows === null && <div className={`${card} h-20 animate-pulse`} />}
      {rows?.length === 0 && <Empty>Nadie en lista de espera todavía.</Empty>}
      {rows && rows.length > 0 && (
        <div className={`${card} overflow-x-auto p-0`}>
          <table className="w-full text-left text-sm">
            <thead className="text-xs text-subtle"><tr><th className="p-3">Ciudad</th><th className="p-3">Esperando</th><th className="p-3">Avisados</th><th className="p-3">Último</th><th className="p-3" /></tr></thead>
            <tbody>
              {rows.map((c) => (
                <tr key={c.city_key} className="border-t border-line">
                  <td className="p-3 font-semibold">{c.city}</td>
                  <td className="p-3">{c.waiting}</td>
                  <td className="p-3">{c.notified}</td>
                  <td className="p-3 whitespace-nowrap">{when(c.last_signup)}</td>
                  <td className="p-3 text-right">
                    {c.waiting > 0 && <Button size="sm" variant="secondary" loading={sending === c.city_key} onClick={() => void notify(c)}><Send size={14} /> Avisar apertura</Button>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
