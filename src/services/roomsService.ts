import { api, rpcSafe } from "../lib/api";
import type { Room, RoomStatus } from "../types/db";

/** Habitaciones de un piso (de cualquier anunciante), ordenadas. */
export async function listRooms(providerId: string): Promise<Room[]> {
  const { rooms } = await api.get<{ rooms: Room[] }>(`/rooms?provider=${providerId}`);
  return rooms;
}

/** Habitaciones del usuario actual. */
export async function listMyRooms(): Promise<Room[]> {
  const { rooms } = await api.get<{ rooms: Room[] }>("/rooms");
  return rooms;
}

export async function addRoom(room: { name: string; price: number; description?: string; position?: number }) {
  await api.post("/rooms", { name: room.name.trim(), price: room.price, description: room.description ?? "", position: room.position ?? 0 });
}

export async function updateRoom(id: string, patch: Partial<Pick<Room, "name" | "price" | "description" | "position">>) {
  await api.patch(`/rooms/${id}`, patch);
}

export async function deleteRoom(id: string) {
  await api.del(`/rooms/${id}`);
}

/** Marca una habitación como disponible o alquilada. */
export async function setRoomStatus(id: string, status: RoomStatus) {
  const { error } = await rpcSafe("set_room_status", { p_room: id, p_status: status });
  if (error) throw error;
}

/** Publica u oculta el anuncio entero. */
export async function setListingAvailable(available: boolean) {
  const { error } = await rpcSafe("set_listing_available", { p_available: available });
  if (error) throw error;
}

/**
 * "He encontrado roomie". Si se pasa una habitación, la marca como alquilada.
 * Devuelve true si, con ello, el anuncio queda oculto (no quedan libres o era
 * de una sola plaza).
 */
export async function foundRoomie(roomId?: string): Promise<boolean> {
  const { data, error } = await rpcSafe("found_roomie", { p_room: roomId ?? null });
  if (error) throw error;
  return Boolean(data);
}
