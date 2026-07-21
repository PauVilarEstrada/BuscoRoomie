import { supabase } from "../lib/supabase";
import type { AppNotification } from "../types/db";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { uniqueTopic } from "../lib/realtime";

export async function fetchNotifications(userId: string): Promise<AppNotification[]> {
  const { data } = await supabase
    .from("notifications")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(30);
  return (data as AppNotification[]) ?? [];
}

export async function markAllRead(userId: string) {
  await supabase.from("notifications").update({ read: true }).eq("user_id", userId).eq("read", false);
}

export function subscribeToNotifications(
  userId: string,
  onNotification: (n: AppNotification) => void
): RealtimeChannel {
  return supabase
    .channel(uniqueTopic(`notifications-${userId}`))
    .on(
      "postgres_changes",
      { event: "INSERT", schema: "public", table: "notifications", filter: `user_id=eq.${userId}` },
      (payload) => onNotification(payload.new as AppNotification)
    )
    .subscribe();
}
