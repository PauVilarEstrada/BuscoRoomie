import { supabase } from "../lib/supabase";
import type { Room, RoomStatus } from "../types/db";

/** Habitaciones de un piso (de cualquier anunciante), ordenadas. */
export async function listRooms(providerId: string): Promise<Room[]> {
  const { data } = await supabase
    .from("rooms")
    .select("*")
    .eq("provider_id", providerId)
    .order("position", { ascending: true });
  return (data as Room[]) ?? [];
}

/** Habitaciones del usuario actual. */
export async function listMyRooms(): Promise<Room[]> {
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return [];
  return listRooms(auth.user.id);
}

export async function addRoom(room: { name: string; price: number; description?: string; position?: number }) {
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) throw new Error("No hay sesión");
  const { error } = await supabase.from("rooms").insert({
    provider_id: auth.user.id,
    name: room.name.trim(),
    price: room.price,
    description: (room.description ?? "").trim(),
    position: room.position ?? 0,
  });
  if (error) throw error;
}

export async function updateRoom(id: string, patch: Partial<Pick<Room, "name" | "price" | "description" | "position">>) {
  const { error } = await supabase.from("rooms").update(patch).eq("id", id);
  if (error) throw error;
}

export async function deleteRoom(id: string) {
  const { error } = await supabase.from("rooms").delete().eq("id", id);
  if (error) throw error;
}

/** Marca una habitación como disponible o alquilada. */
export async function setRoomStatus(id: string, status: RoomStatus) {
  const { error } = await supabase.rpc("set_room_status", { p_room: id, p_status: status });
  if (error) throw error;
}

/** Publica u oculta el anuncio entero. */
export async function setListingAvailable(available: boolean) {
  const { error } = await supabase.rpc("set_listing_available", { p_available: available });
  if (error) throw error;
}

/**
 * "He encontrado roomie". Si se pasa una habitación, la marca como alquilada.
 * Devuelve true si, con ello, el anuncio queda oculto (no quedan libres o era
 * de una sola plaza).
 */
export async function foundRoomie(roomId?: string): Promise<boolean> {
  const { data, error } = await supabase.rpc("found_roomie", { p_room: roomId ?? null });
  if (error) throw error;
  return Boolean(data);
}
