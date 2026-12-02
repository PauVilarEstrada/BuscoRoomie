import { tx } from "./tx";
/**
 * Envía a nuestra API los errores del navegador (sin servicios externos).
 * Se deduplican en el cliente para no inundar la base de datos.
 */
const sent = new Set<string>();
const MAX_PER_SESSION = 20;

export function reportError(error: unknown, context?: string) {
  const err = error instanceof Error ? error : new Error(String(error));
  const message = context ? `${context}: ${err.message}` : err.message;
  if (sent.has(message) || sent.size >= MAX_PER_SESSION) return;
  sent.add(message);
  const body = JSON.stringify({ message, stack: err.stack ?? null, url: location.pathname });
  // keepalive: llega aunque la página se esté cerrando
  void (async () => {
    try {
      await fetch("/api/errors", { method: "POST", headers: { "Content-Type": "application/json" }, body, keepalive: true });
    } catch {
      /* sin red: se pierde este aviso */
    }
  })();
}

export function initErrorReporting() {
  window.addEventListener("error", (e) => reportError(e.error ?? e.message, "window.onerror"));
  window.addEventListener("unhandledrejection", (e) => reportError(e.reason, tx("promesa sin capturar")));
}
