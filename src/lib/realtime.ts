/**
 * Tiempo real propio, sin SDK de terceros.
 *
 *  · Si el servidor publica configuración de Supabase Realtime, abre un
 *    WebSocket (protocolo Phoenix) y escucha "señales" en el tema secreto del
 *    usuario: { msg | gmsg | notif | match }. Las señales no llevan contenido;
 *    la app pide los datos a la API, que comprueba permisos.
 *  · Siempre hay sondeo de respaldo a /api/sync (más lento si hay WebSocket).
 *  · Temas de conversación para "escribiendo…" (cliente a cliente).
 */
import { api } from "./api";

export type SignalEvent = "msg" | "gmsg" | "notif" | "match" | "sync" | "call";
export interface Signal {
  event: SignalEvent;
  payload: Record<string, unknown>;
}

interface PhoenixMessage {
  topic: string;
  event: string;
  payload: Record<string, unknown>;
  ref: string | null;
}

const HEARTBEAT_MS = 25_000;
const POLL_FAST_MS = 5_000;
const POLL_SLOW_MS = 30_000;
const RECONNECT_BASE_MS = 1_000;
const RECONNECT_MAX_MS = 30_000;
const BACKOFF = 2;

type Handler = (s: Signal) => void;
const handlers = new Set<Handler>();
const topicHandlers = new Map<string, Set<(event: string, payload: Record<string, unknown>) => void>>();

let socket: WebSocket | null = null;
let userTopic: string | null = null;
let config: { url: string; key: string } | null = null;
let heartbeat: ReturnType<typeof setInterval> | null = null;
let pollTimer: ReturnType<typeof setTimeout> | null = null;
let ref = 0;
let reconnectDelay = RECONNECT_BASE_MS;
let lastSync = "";
let stopped = true;

const nextRef = () => String((ref += 1));
const emit = (s: Signal) => handlers.forEach((h) => h(s));

/** ¿Hay conexión de tiempo real (necesaria para videollamadas)? */
export const isRealtimeConnected = () => socket?.readyState === WebSocket.OPEN;

/** Escucha señales globales del usuario. Devuelve la función para dejar de escuchar. */
export function onSignal(handler: Handler): () => void {
  handlers.add(handler);
  return () => handlers.delete(handler);
}

function send(msg: PhoenixMessage) {
  if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(msg));
}

function join(topic: string) {
  send({
    topic: `realtime:${topic}`,
    event: "phx_join",
    payload: { config: { broadcast: { self: false, ack: false }, presence: { key: "" }, private: false } },
    ref: nextRef(),
  });
}

function onMessage(raw: MessageEvent<string>) {
  const msg = JSON.parse(raw.data) as PhoenixMessage;
  if (msg.event !== "broadcast") return;
  const topic = msg.topic.replace("realtime:", "");
  const inner = msg.payload as { event?: string; payload?: Record<string, unknown> };
  if (topic === userTopic && inner.event) {
    emit({ event: inner.event as SignalEvent, payload: inner.payload ?? {} });
    return;
  }
  topicHandlers.get(topic)?.forEach((h) => h(inner.event ?? "", inner.payload ?? {}));
}

function connect() {
  if (!config || !userTopic || stopped) return;
  // Esquema http(s) → ws(s): "https://x.supabase.co" → "wss://x.supabase.co"; no toca "wss://x".
  // https://regex101.com/?flavor=javascript&regex=%5Ehttp&testString=https%3A%2F%2Fx.supabase.co
  const url = `${config.url.replace(/^http/, "ws")}/realtime/v1/websocket?apikey=${encodeURIComponent(config.key)}&vsn=1.0.0`;
  socket = new WebSocket(url);
  socket.onopen = () => {
    reconnectDelay = RECONNECT_BASE_MS;
    if (userTopic) join(userTopic);
    topicHandlers.forEach((_, topic) => join(topic));
    heartbeat = setInterval(() => send({ topic: "phoenix", event: "heartbeat", payload: {}, ref: nextRef() }), HEARTBEAT_MS);
  };
  socket.onmessage = onMessage;
  socket.onclose = () => {
    if (heartbeat) clearInterval(heartbeat);
    socket = null;
    if (stopped) return;
    setTimeout(connect, reconnectDelay);
    reconnectDelay = Math.min(reconnectDelay * BACKOFF, RECONNECT_MAX_MS);
  };
}

async function poll() {
  if (stopped) return;
  if (document.visibilityState === "visible") {
    try {
      const s = await api.get<Record<string, unknown>>("/sync");
      const key = JSON.stringify(s);
      if (lastSync && key !== lastSync) emit({ event: "sync", payload: s });
      lastSync = key;
    } catch {
      /* sin red: se reintenta en el siguiente ciclo */
    }
  }
  pollTimer = setTimeout(() => void poll(), socket ? POLL_SLOW_MS : POLL_FAST_MS);
}

/** Arranca el tiempo real para el usuario de la sesión. */
export async function startRealtime(signalKey: string) {
  if (!stopped && userTopic === `u:${signalKey}`) return;
  stopRealtime();
  stopped = false;
  userTopic = `u:${signalKey}`;
  try {
    const cfg = await api.get<{ realtime: { url: string; key: string } | null }>("/config");
    config = cfg.realtime;
  } catch {
    config = null;
  }
  connect();
  void poll();
}

export function stopRealtime() {
  stopped = true;
  if (pollTimer) clearTimeout(pollTimer);
  socket?.close();
  socket = null;
  userTopic = null;
  lastSync = "";
}

/**
 * Tema efímero de una conversación (para "escribiendo…"). La clave del tema
 * solo la conocen los participantes (la API la da al abrir la conversación).
 */
export function joinConversationTopic(signalKey: string, onEvent: (event: string, payload: Record<string, unknown>) => void) {
  const topic = `c:${signalKey}`;
  const set = topicHandlers.get(topic) ?? new Set();
  set.add(onEvent);
  topicHandlers.set(topic, set);
  join(topic);
  return {
    send(event: string, payload: Record<string, unknown>) {
      send({ topic: `realtime:${topic}`, event: "broadcast", payload: { type: "broadcast", event, payload }, ref: nextRef() });
    },
    leave() {
      set.delete(onEvent);
      if (set.size === 0) {
        topicHandlers.delete(topic);
        send({ topic: `realtime:${topic}`, event: "phx_leave", payload: {}, ref: nextRef() });
      }
    },
  };
}
