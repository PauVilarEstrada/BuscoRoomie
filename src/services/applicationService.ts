import { supabase } from "../lib/supabase";
import { compressImage } from "../lib/imageCompression";
import type { Profile } from "../types/db";

export interface Application {
  id: string;
  applicant_id: string;
  provider_id: string;
  message: string | null;
  doc_path: string | null;
  move_in: string | null;
  status: "pending" | "accepted" | "rejected";
  created_at: string;
  applicant?: Profile;
}

/** Enviar una solicitud formal de habitación (con documentación opcional). */
export async function applyToRoom(providerId: string, message: string, moveIn: string, doc?: File) {
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) throw new Error("No hay sesión");
  let docPath: string | null = null;
  if (doc) {
    const file = doc.type.startsWith("image/") ? await compressImage(doc) : doc;
    docPath = `${auth.user.id}/app-${providerId}-${Date.now()}-${file.name}`;
    const { error } = await supabase.storage.from("documents").upload(docPath, file);
    if (error) throw error;
  }
  const { error } = await supabase.from("applications").upsert(
    { applicant_id: auth.user.id, provider_id: providerId, message: message.slice(0, 500) || null, move_in: moveIn || null, doc_path: docPath },
    { onConflict: "applicant_id,provider_id" }
  );
  if (error) throw error;
}

/** Solicitudes recibidas (para el anunciante). */
export async function getReceivedApplications(): Promise<Application[]> {
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return [];
  const { data } = await supabase
    .from("applications")
    .select("*, applicant:profiles!applications_applicant_id_fkey(*, photos(*))")
    .eq("provider_id", auth.user.id)
    .order("created_at", { ascending: false });
  return ((data ?? []) as unknown as Application[]);
}

export async function setApplicationStatus(id: string, status: "accepted" | "rejected") {
  await supabase.rpc("set_application_status", { p_app: id, p_status: status });
}

export function documentUrl(path: string): string {
  return supabase.storage.from("documents").getPublicUrl(path).data.publicUrl;
}
