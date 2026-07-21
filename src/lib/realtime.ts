import { supabase } from "./supabase";
import type { RealtimeChannel } from "@supabase/supabase-js";

/**
 * Utilidades para los canales de tiempo real.
 *
 * EL PROBLEMA QUE RESUELVEN
 * `supabase.channel("nombre")` devuelve SIEMPRE la misma instancia para un
 * nombre dado. Y `channel.unsubscribe()` corta la conexión pero NO borra el
 * canal del registro interno del cliente.
 *
 * Resultado: si un componente se monta, se desmonta y se vuelve a montar
 * (React lo hace a propósito en modo desarrollo para detectar fugas), la
 * segunda vez recuperamos un canal que ya pasó por `subscribe()` y al
 * llamar a `.on()` revienta con:
 *
 *   "cannot add `postgres_changes` callbacks ... after `subscribe()`"
 *
 * LA SOLUCIÓN
 *   · `uniqueTopic()` para canales de escucha de la base de datos: cada
 *     suscripción usa un nombre propio, así nunca se reutiliza una instancia.
 *     El nombre del canal aquí es irrelevante, cada cliente escucha por su cuenta.
 *   · `closeChannel()` en la limpieza: usa removeChannel(), que sí desregistra.
 *
 * OJO: los canales de *broadcast* (como el de "escribiendo…") NO pueden llevar
 * nombre único, porque las dos personas tienen que estar en el mismo canal para
 * oírse. Para esos basta con cerrarlos bien.
 */

/** Añade un sufijo aleatorio para que cada suscripción tenga su propio canal. */
export function uniqueTopic(base: string): string {
  return `${base}-${Math.random().toString(36).slice(2, 10)}`;
}

/** Cierra y desregistra un canal. Seguro de llamar con null/undefined. */
export function closeChannel(channel?: RealtimeChannel | null): void {
  if (channel) void supabase.removeChannel(channel);
}
