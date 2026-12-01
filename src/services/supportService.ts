import { api, rpcSafe } from "../lib/api";

/**
 * Registra una pregunta que el chatbot no supo responder.
 *
 * No guardamos quién la hizo: solo el texto y el idioma. Sirve para saber qué
 * preguntas añadir a public/faq/qa.*.txt y que el bot mejore sin coste alguno.
 * Los fallos se ignoran en silencio: esto nunca debe molestar al usuario.
 */
const MAX_QUESTION = 300;

export async function logFaqMiss(question: string, lang: string): Promise<void> {
  await api.post("/support/faq-miss", { question: question.slice(0, MAX_QUESTION), lang: (lang || "es").split("-")[0] }).catch(() => undefined);
}

/* ------------------------------------------------------------------ */
/* Tickets de soporte (panel de administración)                        */
/* ------------------------------------------------------------------ */

export type SupportStatus = "open" | "in_review" | "answered" | "closed";

export interface SupportTicket {
  id: string;
  user_id: string | null;
  name: string | null;
  email: string;
  lang: string;
  subject: string;
  message: string;
  bot_context: string | null;
  status: SupportStatus;
  admin_notes: string | null;
  created_at: string;
}

export interface FaqGap {
  question: string;
  lang: string;
  times: number;
  last_seen: string;
}

export async function listSupportTickets(status?: SupportStatus): Promise<SupportTicket[]> {
  const { data, error } = await rpcSafe("admin_support_tickets", { p_status: status ?? null });
  if (error) throw error;
  return (data ?? []) as SupportTicket[];
}

export async function setSupportTicket(id: string, status: SupportStatus, notes?: string): Promise<void> {
  const { error } = await rpcSafe("admin_set_support_ticket", {
    p_id: id, p_status: status, p_notes: notes ?? null,
  });
  if (error) throw error;
}

/** Preguntas sin respuesta agrupadas por frecuencia. */
export async function listFaqGaps(): Promise<FaqGap[]> {
  const { data, error } = await rpcSafe("admin_faq_gaps");
  if (error) throw error;
  return (data ?? []) as FaqGap[];
}

/** Crea un ticket desde la app (por ejemplo, desde el chatbot). */
export async function createSupportTicket(input: {
  email: string; subject: string; message: string; lang: string; botContext?: string;
}): Promise<void> {
  await api.post("/support/tickets", {
    email: input.email,
    subject: input.subject,
    message: input.message,
    lang: input.lang.split("-")[0],
    bot_context: input.botContext ?? null,
  });
}
