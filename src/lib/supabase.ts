import { createClient } from "@supabase/supabase-js";

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;

/*
 * Aceptamos los dos nombres de variable, porque Supabase ha cambiado el formato
 * de sus claves públicas:
 *   · VITE_SUPABASE_PUBLISHABLE_KEY → formato nuevo (sb_publishable_...)
 *   · VITE_SUPABASE_ANON_KEY        → formato antiguo (eyJ...)
 * Las dos funcionan igual y ambas son públicas por diseño: lo que protege los
 * datos son las políticas RLS de la base de datos, no el secreto de esta clave.
 */
const anonKey = (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ??
  import.meta.env.VITE_SUPABASE_ANON_KEY) as string | undefined;

/** false si aún no has configurado el .env — la app arranca igualmente en modo demo */
export const isSupabaseConfigured = Boolean(url && anonKey);

if (!isSupabaseConfigured) {
  console.warn(
    "[BuscoRoomie] Supabase no configurado. Copia .env.example a .env y rellena las claves."
  );
}

export const supabase = createClient(
  url ?? "https://placeholder.supabase.co",
  anonKey ?? "placeholder-anon-key"
);
