import { api, rpcSafe } from "../lib/api";
import { compressImage } from "../lib/imageCompression";
import type { Profile } from "../types/db";

export interface Application {
  id: string;
  applicant_id: string;
  provider_id: string;
  message: string | null;
  has_doc?: boolean;
  move_in: string | null;
  status: "pending" | "accepted" | "rejected";
  created_at: string;
  applicant?: Profile;
}

const MAX_MESSAGE = 500;

/** Enviar una solicitud formal de habitación (con documentación opcional). */
export async function applyToRoom(providerId: string, message: string, moveIn: string, doc?: File) {
  const form = new FormData();
  form.set("provider_id", providerId);
  form.set("message", message.slice(0, MAX_MESSAGE));
  if (moveIn) form.set("move_in", moveIn);
  if (doc) {
    const file = doc.type.startsWith("image/") ? await compressImage(doc) : doc;
    form.set("file", file, file.name);
  }
  await api.post("/applications", form);
}

/** Solicitudes recibidas (para el anunciante). */
export async function getReceivedApplications(): Promise<Application[]> {
  const { applications } = await api.get<{ applications: Application[] }>("/applications/received");
  return applications;
}

export async function setApplicationStatus(id: string, status: "accepted" | "rejected") {
  await rpcSafe("set_application_status", { p_app: id, p_status: status });
}

/** Enlace al documento adjunto (la API comprueba que eres el anunciante o el solicitante). */
export function documentUrl(applicationId: string): string {
  return `/api/applications/${applicationId}/doc`;
}
