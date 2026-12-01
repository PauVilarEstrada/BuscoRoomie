import { rpcSafe } from "../lib/api";

export interface Visitor {
  id: string;
  name: string;
  location: string;
  role: string | null;
  last_visit: string;
}

/** Registra que el usuario actual ha visto el perfil `targetId`. Silencioso. */
export async function recordProfileView(targetId: string): Promise<void> {
  try {
    await rpcSafe("record_profile_view", { p_target: targetId });
  } catch { /* sin bloquear la navegación */ }
}

/** Número de visitantes únicos (últimos 30 días). Visible para todos. */
export async function myVisitorCount(): Promise<number> {
  const { data } = await rpcSafe("my_visitor_count");
  return typeof data === "number" ? data : 0;
}

/** Lista de visitantes — solo devuelve datos si el usuario es Pro. */
export async function myVisitors(): Promise<Visitor[]> {
  const { data } = await rpcSafe("my_visitors");
  return (data as Visitor[]) ?? [];
}
