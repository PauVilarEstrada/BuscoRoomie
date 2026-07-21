import { supabase } from "../lib/supabase";
import { compressImage } from "../lib/imageCompression";
import type { Match, Message, Profile, BlockReason } from "../types/db";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { uniqueTopic } from "../lib/realtime";

export interface Conversation {
  match: Match;
  other: Pick<Profile, "id" | "name" | "photos">;
  lastMessage: Message | null;
}

const OTHER_SELECT = "id, name, last_active_at, photos(*)";

export async function listConversations(myId: string): Promise<Conversation[]> {
  const [matchesRes, hiddenRes] = await Promise.all([
    supabase
      .from("matches")
      .select(
        `*, a:profiles!matches_profile_a_fkey(${OTHER_SELECT}), b:profiles!matches_profile_b_fkey(${OTHER_SELECT})`
      )
      .or(`profile_a.eq.${myId},profile_b.eq.${myId}`)
      .order("created_at", { ascending: false }),
    supabase.rpc("get_hidden_profile_ids"),
  ]);

  const hidden = new Set<string>((hiddenRes.data as string[] | null) ?? []);
  const rows = (matchesRes.data ?? []) as (Match & { a: Conversation["other"]; b: Conversation["other"] })[];
  const visible = rows.filter((m) => !hidden.has(m.profile_a) && !hidden.has(m.profile_b));

  // Último mensaje de cada conversación (una query para todas)
  const ids = visible.map((m) => m.id);
  const lastByMatch = new Map<string, Message>();
  if (ids.length) {
    const { data: msgs } = await supabase
      .from("messages")
      .select("*")
      .in("match_id", ids)
      .order("created_at", { ascending: false })
      .limit(300);
    for (const msg of (msgs ?? []) as Message[]) {
      if (!lastByMatch.has(msg.match_id)) lastByMatch.set(msg.match_id, msg);
    }
  }

  return visible.map((m) => ({
    match: m,
    other: m.profile_a === myId ? m.b : m.a,
    lastMessage: lastByMatch.get(m.id) ?? null,
  }));
}

export async function getConversation(matchId: string, myId: string) {
  const { data } = await supabase
    .from("matches")
    .select(
      `*, a:profiles!matches_profile_a_fkey(${OTHER_SELECT}), b:profiles!matches_profile_b_fkey(${OTHER_SELECT})`
    )
    .eq("id", matchId)
    .maybeSingle();
  if (!data) return null;
  const m = data as Match & { a: Conversation["other"]; b: Conversation["other"] };
  return { match: m as Match, other: m.profile_a === myId ? m.b : m.a };
}

export async function getMessages(matchId: string): Promise<Message[]> {
  const { data } = await supabase
    .from("messages")
    .select("*")
    .eq("match_id", matchId)
    .order("created_at", { ascending: true })
    .limit(500);
  return (data as Message[]) ?? [];
}

export async function sendMessage(matchId: string, senderId: string, content: string) {
  const { error } = await supabase
    .from("messages")
    .insert({ match_id: matchId, sender_id: senderId, content });
  if (error) throw error;
}

/** Envía una imagen en el chat (se comprime antes de subir). */
export async function sendImageMessage(matchId: string, senderId: string, file: File, caption = "") {
  const compressed = await compressImage(file, { maxDim: 1600, quality: 0.82 });
  const ext = compressed.name.split(".").pop() ?? "jpg";
  const path = `${senderId}/chat-${matchId}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}.${ext}`;
  const { error: upErr } = await supabase.storage.from("photos").upload(path, compressed);
  if (upErr) throw upErr;
  const { error } = await supabase
    .from("messages")
    .insert({ match_id: matchId, sender_id: senderId, content: caption.slice(0, 1000), image_path: path });
  if (error) throw error;
}

export function messageImageUrl(path: string): string {
  return supabase.storage.from("photos").getPublicUrl(path).data.publicUrl;
}

export function messageAudioUrl(path: string): string {
  return supabase.storage.from("photos").getPublicUrl(path).data.publicUrl;
}

/** Envía una nota de voz al chat. `secs` = duración en segundos. */
export async function sendAudioMessage(matchId: string, senderId: string, blob: Blob, secs: number) {
  const ext = blob.type.includes("mp4") ? "mp4" : blob.type.includes("ogg") ? "ogg" : "webm";
  const path = `${senderId}/voice-${matchId}-${Date.now()}.${ext}`;
  const { error: upErr } = await supabase.storage.from("photos").upload(path, blob, {
    contentType: blob.type || "audio/webm",
  });
  if (upErr) throw upErr;
  const { error } = await supabase.from("messages").insert({
    match_id: matchId, sender_id: senderId, content: "",
    audio_path: path, audio_secs: Math.max(1, Math.round(secs)),
  });
  if (error) throw error;
}

/** Chat en tiempo real: mensajes nuevos (INSERT) y lecturas (UPDATE). */
export function subscribeToMessages(
  matchId: string,
  onMessage: (m: Message) => void,
  onRead?: (m: Message) => void
): RealtimeChannel {
  return supabase
    .channel(uniqueTopic(`chat-${matchId}`))
    .on(
      "postgres_changes",
      { event: "INSERT", schema: "public", table: "messages", filter: `match_id=eq.${matchId}` },
      (payload) => onMessage(payload.new as Message)
    )
    .on(
      "postgres_changes",
      { event: "UPDATE", schema: "public", table: "messages", filter: `match_id=eq.${matchId}` },
      (payload) => onRead?.(payload.new as Message)
    )
    .subscribe();
}

/**
 * Canal de "escribiendo…" por broadcast (no toca la BD).
 * Devuelve { channel, sendTyping }.
 */
export function subscribeTyping(
  matchId: string,
  myId: string,
  onTyping: (from: string) => void
): { channel: RealtimeChannel; sendTyping: () => void } {
  const channel = supabase.channel(`typing-${matchId}`, { config: { broadcast: { self: false } } });
  channel
    .on("broadcast", { event: "typing" }, (p) => {
      const from = (p.payload as { from: string }).from;
      if (from !== myId) onTyping(from);
    })
    .subscribe();
  const sendTyping = () => {
    void channel.send({ type: "broadcast", event: "typing", payload: { from: myId } });
  };
  return { channel, sendTyping };
}

/** Marca como leídos los mensajes recibidos de una conversación. */
export async function markConversationRead(matchId: string) {
  await supabase.rpc("mark_conversation_read", { m_id: matchId });
}

/** Nº de mensajes sin leer por conversación (badges de la bandeja). */
export async function getUnreadCounts(): Promise<Map<string, number>> {
  const { data } = await supabase.rpc("get_unread_counts");
  const map = new Map<string, number>();
  for (const row of (data ?? []) as { match_id: string; unread: number }[]) {
    map.set(row.match_id, Number(row.unread));
  }
  return map;
}

/** Error lanzado cuando se agota el límite diario de chats iniciados. */
export class ChatLimitError extends Error {}

/** Chat directo desde el Feed/Mapa (sin necesidad de match). */
export async function startDirectConversation(targetId: string): Promise<string> {
  const { data, error } = await supabase.rpc("start_direct_conversation", { target: targetId });
  if (error) {
    if (error.message.includes("limite diario de chats")) throw new ChatLimitError(error.message);
    throw error;
  }
  return data as string;
}

/**
 * Bloquear a un usuario (solo disponible desde el chat).
 * El motivo es obligatorio: lo almacenamos para poder banear cuentas
 * reincidentes en el futuro y para estadísticas de moderación.
 */
export async function blockUser(
  myId: string,
  blockedId: string,
  reason: BlockReason,
  details: string
) {
  const { error } = await supabase.from("blocks").insert({
    blocker_id: myId,
    blocked_id: blockedId,
    reason,
    details: details.trim() || null,
  });
  if (error) throw error;
}
