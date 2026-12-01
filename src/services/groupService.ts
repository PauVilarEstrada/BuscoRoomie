import { api, rpcSafe, upload } from "../lib/api";
import { compressImage } from "../lib/imageCompression";
import type { Photo } from "../types/db";
import { onSignal } from "../lib/realtime";

export interface GroupSummary {
  id: string;
  name: string;
  owner_id: string;
  members: number;
  last_message: string | null;
  last_at: string | null;
}

export interface GroupMember {
  id: string;
  name: string;
  photos: Photo[];
}

export interface GroupMessage {
  id: string;
  sender_id: string;
  content: string;
  image_url: string | null;
  created_at: string;
  deleted_at?: string | null;
  reply_to?: string | null;
  reply?: { id: string; sender_id: string; content: string; has_image: boolean } | null;
  reactions: { emoji: string; user_id: string }[];
}

export async function listGroups(): Promise<GroupSummary[]> {
  const { data } = await rpcSafe("my_groups");
  return (data as GroupSummary[]) ?? [];
}

export async function createGroup(name: string): Promise<string> {
  const { data, error } = await rpcSafe("create_group", { p_name: name });
  if (error) throw error;
  return data as string;
}

export async function getGroupMembers(groupId: string): Promise<GroupMember[]> {
  const { data } = await rpcSafe("group_members_list", { p_group: groupId });
  return (data as GroupMember[]) ?? [];
}

export interface GroupInfo {
  id: string; name: string; owner_id: string;
  house_rules: string | null; housewarming_at: string | null; housewarming_note: string | null;
  looking?: boolean; zone?: string | null; budget_pp?: number | null;
  signal_key?: string;
}
export async function getGroupInfo(groupId: string): Promise<GroupInfo | null> {
  try {
    const { group } = await api.get<{ group: GroupInfo }>(`/groups/${groupId}`);
    return group;
  } catch {
    return null;
  }
}

export async function updateGroupMeta(groupId: string, rules: string, hwAt: string | null, hwNote: string) {
  const { error } = await rpcSafe("update_group_meta", {
    p_group: groupId, p_rules: rules || null, p_hw_at: hwAt, p_hw_note: hwNote || null,
  });
  if (error) throw error;
}

export async function getGroupMessages(groupId: string, before?: string): Promise<{ messages: GroupMessage[]; hasMore: boolean }> {
  const q = before ? `?before=${encodeURIComponent(before)}` : "";
  return api.get(`/groups/${groupId}/messages${q}`);
}

export async function sendGroupMessage(groupId: string, content: string, replyTo?: string | null) {
  await api.post(`/groups/${groupId}/messages`, { content, reply_to: replyTo ?? null });
}

const GROUP_IMAGE = { maxDim: 1600, quality: 0.82 };

export async function sendGroupImage(groupId: string, file: File) {
  const img = await compressImage(file, GROUP_IMAGE);
  await upload(`/groups/${groupId}/messages`, img, { kind: "image" }, img.name);
}

export async function deleteGroupMessage(id: string) {
  await api.del(`/group-messages/${id}`);
}

export async function toggleGroupReaction(id: string, emoji: string) {
  await api.post(`/group-messages/${id}/reactions`, { emoji });
}

/** Avisa cuando hay mensajes nuevos en el grupo. */
export function subscribeToGroup(groupId: string, onChange: () => void): () => void {
  return onSignal((sig) => {
    if (sig.event === "sync" || (sig.event === "gmsg" && sig.payload.group === groupId)) onChange();
  });
}

/** Crea un enlace de invitación y devuelve la URL completa para compartir. */
export async function createInviteLink(groupId: string): Promise<string> {
  const { data, error } = await rpcSafe("create_group_invite", { p_group: groupId });
  if (error) throw error;
  return `${window.location.origin}/join/${data as string}`;
}

export interface InviteInfo { group_id: string; name: string; members: number; expired: boolean }

export async function getInvite(token: string): Promise<InviteInfo | null> {
  const { data } = await rpcSafe("get_invite", { p_token: token });
  return (data as InviteInfo) ?? null;
}

export async function joinGroup(token: string): Promise<string> {
  const { data, error } = await rpcSafe("join_group", { p_token: token });
  if (error) throw error;
  return data as string;
}

export async function leaveGroup(groupId: string) {
  await rpcSafe("leave_group", { p_group: groupId });
}

export async function renameGroup(groupId: string, name: string) {
  const { error } = await rpcSafe("rename_group", { p_group: groupId, p_name: name });
  if (error) throw error;
}

export async function removeMember(groupId: string, userId: string) {
  const { error } = await rpcSafe("remove_group_member", { p_group: groupId, p_user: userId });
  if (error) throw error;
}

export async function markGroupRead(groupId: string) {
  await rpcSafe("mark_group_read", { p_group: groupId });
}

/** Nº de mensajes sin leer por grupo. */
export async function groupUnreadCounts(): Promise<Record<string, number>> {
  const { data } = await rpcSafe("group_unread_counts");
  return (data as Record<string, number>) ?? {};
}

// ---------- Grupos abiertos (descubrir / unirse) ----------
export interface OpenGroup {
  id: string; name: string; zone: string | null; budget_pp: number | null; members: number;
  member_previews: { name: string; photos: Photo[] }[];
}

export async function discoverGroups(): Promise<OpenGroup[]> {
  const { data } = await rpcSafe("discover_groups");
  return (data as OpenGroup[]) ?? [];
}

export async function joinOpenGroup(groupId: string): Promise<boolean> {
  const { data } = await rpcSafe("join_open_group", { p_group: groupId });
  return Boolean(data);
}

export async function setGroupLooking(groupId: string, looking: boolean, zone: string, budget: number | null) {
  await rpcSafe("set_group_looking", { p_group: groupId, p_looking: looking, p_zone: zone || null, p_budget: budget });
}
