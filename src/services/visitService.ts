import { supabase } from "../lib/supabase";

export interface Visit {
  id: string;
  match_id: string;
  proposer_id: string;
  scheduled_at: string;
  note: string | null;
  status: "pending" | "accepted" | "declined";
}

export async function getVisits(matchId: string): Promise<Visit[]> {
  const { data } = await supabase
    .from("visits").select("*").eq("match_id", matchId).order("scheduled_at", { ascending: true });
  return (data as Visit[]) ?? [];
}

export async function proposeVisit(matchId: string, when: string, note: string) {
  const { error } = await supabase.rpc("propose_visit", { p_match: matchId, p_when: new Date(when).toISOString(), p_note: note || null });
  if (error) throw error;
}

export async function respondVisit(id: string, status: "accepted" | "declined") {
  await supabase.rpc("respond_visit", { p_visit: id, p_status: status });
}

/**
 * Traducción de un mensaje.
 *
 * 1º intenta la Edge Function `translate` (DeepL/LibreTranslate) si está
 *    desplegada — es la opción de calidad para producción.
 * 2º si no está o falla, traduce directamente desde el navegador con el
 *    endpoint gratuito de Google. Así el botón funciona sin desplegar nada.
 */
export async function translateText(text: string, to = "es"): Promise<string | null> {
  // 1) Edge Function (si está configurada)
  try {
    const { data, error } = await supabase.functions.invoke("translate", { body: { text, to } });
    const out = (data as { text?: string } | null)?.text;
    if (!error && out) return out;
  } catch {
    /* seguimos con el respaldo */
  }

  // 2) Respaldo gratuito en el navegador (detecta el idioma origen solo)
  try {
    const url =
      "https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto" +
      `&tl=${encodeURIComponent(to.toLowerCase())}&dt=t&q=${encodeURIComponent(text)}`;
    const res = await fetch(url);
    if (!res.ok) return null;
    const json = (await res.json()) as [Array<[string]>];
    // json[0] es una lista de segmentos [traducido, original, ...]
    const translated = (json?.[0] ?? []).map((seg) => seg?.[0] ?? "").join("");
    return translated || null;
  } catch {
    return null;
  }
}
