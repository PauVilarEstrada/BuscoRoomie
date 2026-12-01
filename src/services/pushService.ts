import { api } from "../lib/api";

/**
 * Suscripción a notificaciones push (Web Push estándar). La clave pública VAPID
 * la publica nuestra API en /api/config; el envío lo hace nuestro servidor.
 */
async function vapidKey(): Promise<string | null> {
  const cfg = await api.get<{ vapidPublicKey: string | null }>("/config").catch(() => null);
  return cfg?.vapidPublicKey ?? null;
}

export function pushSupported(): boolean {
  return "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
}

function urlBase64ToUint8Array(base64: string): Uint8Array {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const b64 = (base64 + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(b64);
  return Uint8Array.from([...raw].map((c) => c.charCodeAt(0)));
}

/** Pide permiso, se suscribe y guarda la suscripción en la BD. */
export async function subscribeToPush(): Promise<boolean> {
  const VAPID_PUBLIC_KEY = await vapidKey();
  if (!pushSupported() || !VAPID_PUBLIC_KEY) return false;
  const perm = await Notification.requestPermission();
  if (perm !== "granted") return false;

  const reg = await navigator.serviceWorker.ready;
  const key = urlBase64ToUint8Array(VAPID_PUBLIC_KEY);
  const sub = await reg.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: key.buffer as ArrayBuffer,
  });

  const json = sub.toJSON();
  if (!json.keys?.p256dh || !json.keys.auth) return false;
  await api.put("/push-subscription", { endpoint: sub.endpoint, p256dh: json.keys.p256dh, auth: json.keys.auth });
  return true;
}
