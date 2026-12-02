import { tx } from "../../lib/tx";
import { useEffect, useState } from "react";
import { Plus, Trash2, Check, DoorOpen, CircleCheck } from "lucide-react";
import Button from "../ui/Button";
import { TextInput } from "../ui/forms";
import {
  listMyRooms, addRoom, updateRoom, deleteRoom, setRoomStatus,
} from "../../services/roomsService";
import type { Room } from "../../types/db";

/**
 * Gestión de las habitaciones del piso (para el perfil "Ofrezco habitación").
 * Añadir, editar precio/nombre/descripción, marcar disponible/alquilada y borrar.
 * Si el piso tiene una sola habitación no hace falta usarlo.
 */
export default function RoomsManager() {
  const [rooms, setRooms] = useState<Room[]>([]);
  const [loading, setLoading] = useState(true);
  const [nueva, setNueva] = useState({ name: "", price: "", description: "" });
  const [adding, setAdding] = useState(false);

  async function load() {
    setRooms(await listMyRooms());
    setLoading(false);
  }
  useEffect(() => { void load(); }, []);

  async function add() {
    const price = Number(nueva.price);
    if (!nueva.name.trim() || !price) return;
    setAdding(true);
    await addRoom({ name: nueva.name, price, description: nueva.description, position: rooms.length }).catch(() => {});
    setNueva({ name: "", price: "", description: "" });
    setAdding(false);
    await load();
  }

  async function toggle(r: Room) {
    const next = r.status === "disponible" ? "alquilada" : "disponible";
    setRooms((rs) => rs.map((x) => (x.id === r.id ? { ...x, status: next } : x)));
    await setRoomStatus(r.id, next).catch(() => load());
  }

  async function remove(id: string) {
    setRooms((rs) => rs.filter((x) => x.id !== id));
    await deleteRoom(id).catch(() => load());
  }

  async function saveField(id: string, patch: Partial<Room>) {
    await updateRoom(id, patch).catch(() => {});
  }

  if (loading) return <div className="h-16 animate-pulse rounded-xl bg-surface-2" />;

  return (
    <div className="space-y-3">
      <p className="text-sm text-muted">
        {tx("Si tu piso tiene")}{" "}<strong>{tx("varias habitaciones")}</strong>{tx(", añádelas aquí con su precio y estado. Cuando alquiles una, márcala como alquilada: el anuncio sigue publicado mientras quede alguna libre.")}
      </p>

      {rooms.map((r) => (
        <div key={r.id} className="rounded-2xl border border-line p-3">
          <div className="flex items-center gap-2">
            <TextInput
              defaultValue={r.name}
              placeholder={tx("Nombre (ej. Habitación exterior)")}
              onBlur={(e) => saveField(r.id, { name: e.target.value })}
              className="flex-1"
            />
            <div className="flex w-24 items-center gap-1">
              <TextInput
                type="number" defaultValue={String(r.price)} min={1}
                onBlur={(e) => saveField(r.id, { price: Number(e.target.value) || r.price })}
              />
              <span className="text-sm text-subtle">€</span>
            </div>
          </div>
          <TextInput
            defaultValue={r.description}
            placeholder={tx("Descripción corta (ej. con balcón, cama doble)")}
            onBlur={(e) => saveField(r.id, { description: e.target.value })}
            className="mt-2"
          />
          <div className="mt-2 flex items-center justify-between">
            <button
              onClick={() => toggle(r)}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold ${
                r.status === "disponible"
                  ? "bg-emerald-100 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400"
                  : "bg-zinc-200 text-muted dark:bg-zinc-700 dark:text-zinc-300"
              }`}
            >
              {r.status === "disponible" ? <><DoorOpen size={13} /> {tx("Disponible")}</> : <><CircleCheck size={13} /> {tx("Alquilada")}</>}
            </button>
            <button onClick={() => remove(r.id)} aria-label={tx("Borrar habitación")}
              className="grid h-8 w-8 place-items-center rounded-full text-subtle hover:bg-red-50 hover:text-red-500 dark:hover:bg-red-500/10">
              <Trash2 size={15} />
            </button>
          </div>
        </div>
      ))}

      {/* Añadir habitación */}
      <div className="rounded-2xl border border-dashed border-line p-3">
        <div className="flex items-center gap-2">
          <TextInput value={nueva.name} onChange={(e) => setNueva({ ...nueva, name: e.target.value })}
            placeholder={tx("Nombre de la habitación")} className="flex-1" />
          <div className="flex w-24 items-center gap-1">
            <TextInput type="number" value={nueva.price} min={1}
              onChange={(e) => setNueva({ ...nueva, price: e.target.value })} placeholder="€" />
          </div>
        </div>
        <TextInput value={nueva.description} onChange={(e) => setNueva({ ...nueva, description: e.target.value })}
          placeholder={tx("Descripción (opcional)")} className="mt-2" />
        <Button onClick={add} disabled={adding || !nueva.name.trim() || !nueva.price} variant="secondary" className="mt-2 w-full">
          {adding ? <Check size={16} /> : <><Plus size={16} /> {tx("Añadir habitación")}</>}
        </Button>
      </div>
    </div>
  );
}
