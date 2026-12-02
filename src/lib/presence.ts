import { tx } from "./tx";
import { rpc } from "./api";

export type Presence = "now" | "recent" | "today" | "offline";

/** Deriva el estado de actividad a partir de last_active_at. */
export function presenceOf(lastActiveAt?: string | null): Presence {
  if (!lastActiveAt) return "offline";
  const mins = (Date.now() - new Date(lastActiveAt).getTime()) / 60000;
  if (mins < 5) return "now";        // activo ahora
  if (mins < 60) return "recent";    // activo hace poco
  if (mins < 60 * 24) return "today"; // activo hoy
  return "offline";
}

export function presenceLabel(p: Presence): string | null {
  switch (p) {
    case "now": return tx("Activo ahora");
    case "recent": return tx("Activo hace un rato");
    case "today": return tx("Activo hoy");
    default: return null;
  }
}

/** Marca al usuario como activo (heartbeat). Throttle de 60s. */
let lastPing = 0;
export function touchActive() {
  const now = Date.now();
  if (now - lastPing < 60_000) return;
  lastPing = now;
  void rpc("touch_active").catch(() => undefined);
}
