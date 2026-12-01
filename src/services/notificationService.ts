import { api } from "../lib/api";
import { onSignal } from "../lib/realtime";
import type { AppNotification } from "../types/db";

export async function fetchNotifications(): Promise<AppNotification[]> {
  const { notifications } = await api.get<{ notifications: AppNotification[] }>("/notifications");
  return notifications;
}

export async function markAllRead() {
  await api.post("/notifications/read");
}

/** Avisa cuando llega una notificación nueva (o, sin WebSocket, en cada sondeo con cambios). */
export function subscribeToNotifications(onChange: () => void): () => void {
  return onSignal((s) => {
    if (s.event === "notif" || s.event === "match" || s.event === "sync") onChange();
  });
}
