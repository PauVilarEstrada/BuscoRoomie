import { api, ApiError, rpc, upload } from "../lib/api";
import { compressImage } from "../lib/imageCompression";
import { joinConversationTopic, onSignal } from "../lib/realtime";
import type { Photo } from "../types/db";
import type { BlockReason } from "../types/db";

const CHAT_IMAGE_MAX_DIM = 1600;
const CHAT_IMAGE_QUALITY = 0.82;
const CHAT_IMAGE = { maxDim: CHAT_IMAGE_MAX_DIM, quality: CHAT_IMAGE_QUALITY };

export interface MiniProfile {
  id: string;
  name: string;
  last_active_at: string | null;
  id_verified?: boolean;
  role?: string | null;
  photos: Pick<Photo, "id" | "storage_path" | "kind" | "is_avatar" | "position">[];
}

export interface Reaction {
  emoji: string;
  user_id: string;
}

export interface ChatMessage {
  id: string;
  sender_id: string;
  created_at: string;
  edited_at?: string | null;
  deleted_at?: string | null;
  content: string;
  reply_to?: string | null;
  reply?: { id: string; sender_id: string; content: string; has_image: boolean } | null;
  image_url?: string | null;
  audio_url?: string | null;
  audio_secs?: number | null;
  read?: boolean;
  read_at?: string | null;
  reactions: Reaction[];
  /** Perfil o anuncio compartido como tarjeta. */
  card?: MiniProfile | null;
  /** Posible estafa detectada por el servidor (solo se avisa a quien lo recibe). */
  risk?: "payment" | "external_link" | "off_platform" | null;
  /** Solo en cliente: mensaje enviándose o fallido. */
  status?: "sending" | "failed";
}

export interface Conversation {
  id: string;
  source: "swipe" | "direct";
  created_at: string;
  started_by: string | null;
  signal_key: string;
  other: MiniProfile;
  last_message: { id: string; sender_id: string; created_at: string; content: string; kind: "text" | "image" | "audio" | "card" | "deleted"; read: boolean } | null;
  unread: number;
}

export interface ConversationDetail {
  id: string;
  source: "swipe" | "direct";
  created_at: string;
  signal_key: string;
  other: MiniProfile;
}

export interface MessagePage {
  messages: ChatMessage[];
  hasMore: boolean;
}

export async function listConversations(): Promise<Conversation[]> {
  const { conversations } = await api.get<{ conversations: Conversation[] }>("/conversations");
  return conversations;
}

export async function getConversation(matchId: string): Promise<ConversationDetail | null> {
  try {
    const { conversation } = await api.get<{ conversation: ConversationDetail }>(`/conversations/${matchId}`);
    return conversation;
  } catch {
    return null;
  }
}

export async function getMessages(matchId: string, before?: string): Promise<MessagePage> {
  const q = before ? `?before=${encodeURIComponent(before)}` : "";
  return api.get<MessagePage>(`/conversations/${matchId}/messages${q}`);
}

export async function sendMessage(matchId: string, content: string, replyTo?: string | null): Promise<ChatMessage> {
  const { message } = await api.post<{ message: ChatMessage }>(`/conversations/${matchId}/messages`, { content, reply_to: replyTo ?? null });
  return message;
}

export async function sendImageMessage(matchId: string, file: File, caption = "", replyTo?: string | null) {
  const compressed = await compressImage(file, CHAT_IMAGE);
  const { message } = await upload<{ message: ChatMessage }>(
    `/conversations/${matchId}/messages`, compressed, { kind: "image", caption, reply_to: replyTo ?? null }, compressed.name,
  );
  return message;
}

export async function sendAudioMessage(matchId: string, blob: Blob, secs: number) {
  const { message } = await upload<{ message: ChatMessage }>(
    `/conversations/${matchId}/messages`, blob, { kind: "audio", secs: Math.max(1, Math.round(secs)) }, "voice",
  );
  return message;
}

/** Comparte un perfil o anuncio como tarjeta en una conversación. */
export async function sendCard(matchId: string, profileId: string, comment = ""): Promise<ChatMessage> {
  const { message } = await api.post<{ message: ChatMessage }>(`/conversations/${matchId}/messages`, { content: comment, card_profile_id: profileId });
  return message;
}

/** Avisa al otro participante de una videollamada entrante (o la cancela). */
export async function ringCall(matchId: string, action: "ring" | "cancel") {
  await api.post(`/conversations/${matchId}/call`, { action });
}

export async function editMessage(id: string, content: string) {
  await api.patch(`/messages/${id}`, { content });
}

export async function deleteMessage(id: string) {
  await api.del(`/messages/${id}`);
}

export async function toggleReaction(id: string, emoji: string): Promise<boolean> {
  const { active } = await api.post<{ active: boolean }>(`/messages/${id}/reactions`, { emoji });
  return active;
}

export async function markConversationRead(matchId: string) {
  await api.post(`/conversations/${matchId}/read`).catch(() => undefined);
}

/** Avisa cuando cambia algo en esta conversación (o, sin WebSocket, en cualquier sondeo). */
export function subscribeToConversation(matchId: string, onChange: () => void): () => void {
  return onSignal((s) => {
    if (s.event === "sync" || (s.event === "msg" && s.payload.conv === matchId)) onChange();
  });
}

const TYPING_EVENT = "typing";

/** "Escribiendo…": canal efímero entre los dos participantes. */
export function subscribeTyping(signalKey: string, myId: string, onTyping: () => void) {
  const topic = joinConversationTopic(signalKey, (event, payload) => {
    if (event === TYPING_EVENT && payload.from !== myId) onTyping();
  });
  return {
    sendTyping: () => topic.send(TYPING_EVENT, { from: myId }),
    leave: () => topic.leave(),
  };
}

/** Mensajes sin leer por conversación. */
export async function getUnreadCounts(): Promise<Map<string, number>> {
  const rows = await rpc<{ match_id: string; unread: number }[]>("get_unread_counts").catch(() => []);
  return new Map((rows ?? []).map((r) => [r.match_id, Number(r.unread)]));
}

export class ChatLimitError extends Error {}

/** Abre (o recupera) un chat directo desde el Feed o el mapa. */
export async function startDirectConversation(targetId: string): Promise<string> {
  try {
    return await rpc<string>("start_direct_conversation", { target: targetId });
  } catch (err) {
    if (err instanceof ApiError && err.message.includes("limite diario de chats")) throw new ChatLimitError(err.message);
    throw err;
  }
}

export async function blockUser(blockedId: string, reason: BlockReason, details: string) {
  await api.post("/blocks", { blocked_id: blockedId, reason, details });
}
