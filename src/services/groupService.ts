import { supabase } from "../lib/supabase";
import { compressImage } from "../lib/imageCompression";
import type { Photo } from "../types/db";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { uniqueTopic } from "../lib/realtime";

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
  group_id: string;
  sender_id: string;
  content: string;
  image_path: string | null;
  created_at: string;
}

export async function listGroups(): Promise<GroupSummary[]> {
  const { data } = await supabase.rpc("my_groups");
  return (data as GroupSummary[]) ?? [];
}

export async function createGroup(name: string): Promise<string> {
  const { data, error } = await supabase.rpc("create_group", { p_name: name });
  if (error) throw error;
  return data as string;
}

export async function getGroupMembers(groupId: string): Promise<GroupMember[]> {
  const { data } = await supabase.rpc("group_members_list", { p_group: groupId });
  return (data as GroupMember[]) ?? [];
}

export interface GroupInfo {
  id: string; name: string; owner_id: string;
  house_rules: string | null; housewarming_at: string | null; housewarming_note: string | null;
  looking?: boolean; zone?: string | null; budget_pp?: number | null;
}
export async function getGroupInfo(groupId: string): Promise<GroupInfo | null> {
  const { data } = await supabase
    .from("group_chats")
    .select("id, name, owner_id, house_rules, housewarming_at, housewarming_note, looking, zone, budget_pp")
    .eq("id", groupId).maybeSingle();
  return (data as GroupInfo) ?? null;
}

export async function updateGroupMeta(groupId: string, rules: string, hwAt: string | null, hwNote: string) {
  const { error } = await supabase.rpc("update_group_meta", {
    p_group: groupId, p_rules: rules || null, p_hw_at: hwAt, p_hw_note: hwNote || null,
  });
  if (error) throw error;
}

export async function getGroupMessages(groupId: string): Promise<GroupMessage[]> {
  const { data } = await supabase
    .from("group_messages")
    .select("*")
    .eq("group_id", groupId)
    .order("created_at", { ascending: true })
    .limit(500);
  return (data as GroupMessage[]) ?? [];
}

export async function sendGroupMessage(groupId: string, senderId: string, content: string) {
  const { error } = await supabase
    .from("group_messages")
    .insert({ group_id: groupId, sender_id: senderId, content });
  if (error) throw error;
}

export async function sendGroupImage(groupId: string, senderId: string, file: File) {
  const img = await compressImage(file, { maxDim: 1600, quality: 0.82 });
  const path = `${senderId}/group-${groupId}-${Date.now()}.jpg`;
  const { error: upErr } = await supabase.storage.from("photos").upload(path, img);
  if (upErr) throw upErr;
  const { error } = await supabase
    .from("group_messages")
    .insert({ group_id: groupId, sender_id: senderId, content: "", image_path: path });
  if (error) throw error;
}

export function subscribeToGroup(groupId: string, onMessage: (m: GroupMessage) => void): RealtimeChannel {
  return supabase
    .channel(uniqueTopic(`group-${groupId}`))
    .on("postgres_changes",
      { event: "INSERT", schema: "public", table: "group_messages", filter: `group_id=eq.${groupId}` },
      (payload) => onMessage(payload.new as GroupMessage))
    .subscribe();
}

/** Crea un enlace de invitación y devuelve la URL completa para compartir. */
export async function createInviteLink(groupId: string): Promise<string> {
  const { data, error } = await supabase.rpc("create_group_invite", { p_group: groupId });
  if (error) throw error;
  return `${window.location.origin}/join/${data as string}`;
}

export interface InviteInfo { group_id: string; name: string; members: number; expired: boolean }

export async function getInvite(token: string): Promise<InviteInfo | null> {
  const { data } = await supabase.rpc("get_invite", { p_token: token });
  return (data as InviteInfo) ?? null;
}

export async function joinGroup(token: string): Promise<string> {
  const { data, error } = await supabase.rpc("join_group", { p_token: token });
  if (error) throw error;
  return data as string;
}

export async function leaveGroup(groupId: string) {
  await supabase.rpc("leave_group", { p_group: groupId });
}

export async function renameGroup(groupId: string, name: string) {
  const { error } = await supabase.rpc("rename_group", { p_group: groupId, p_name: name });
  if (error) throw error;
}

export async function removeMember(groupId: string, userId: string) {
  const { error } = await supabase.rpc("remove_group_member", { p_group: groupId, p_user: userId });
  if (error) throw error;
}

export async function markGroupRead(groupId: string) {
  await supabase.rpc("mark_group_read", { p_group: groupId });
}

/** Nº de mensajes sin leer por grupo. */
export async function groupUnreadCounts(): Promise<Record<string, number>> {
  const { data } = await supabase.rpc("group_unread_counts");
  return (data as Record<string, number>) ?? {};
}

export function groupImageUrl(path: string): string {
  return supabase.storage.from("photos").getPublicUrl(path).data.publicUrl;
}

// ---------- Grupos abiertos (descubrir / unirse) ----------
export interface OpenGroup {
  id: string; name: string; zone: string | null; budget_pp: number | null; members: number;
  member_previews: { name: string; photos: Photo[] }[];
}

export async function discoverGroups(): Promise<OpenGroup[]> {
  const { data } = await supabase.rpc("discover_groups");
  return (data as OpenGroup[]) ?? [];
}

export async function joinOpenGroup(groupId: string): Promise<boolean> {
  const { data } = await supabase.rpc("join_open_group", { p_group: groupId });
  return Boolean(data);
}

export async function setGroupLooking(groupId: string, looking: boolean, zone: string, budget: number | null) {
  await supabase.rpc("set_group_looking", { p_group: groupId, p_looking: looking, p_zone: zone || null, p_budget: budget });
}
