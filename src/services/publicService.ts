import { api, rpc } from "../lib/api";
import { proofOfWork } from "../lib/pow";

export interface ContactInput {
  name: string;
  email: string;
  subject: string;
  message: string;
  lang: string;
  /** Campo trampa anti-bots (debe ir vacío). */
  website: string;
  /** Milisegundos que la persona ha tardado en rellenar el formulario. */
  elapsed: number;
}

/** Envía el formulario de contacto con prueba de trabajo (sin captcha de terceros). */
export async function sendContact(input: ContactInput): Promise<void> {
  const pow = await proofOfWork();
  await api.post("/contact", { ...input, accept: true, pow });
}

export interface WebStats {
  daily: { day: string; views: number }[];
  paths: { path: string; views: number }[];
  referrers: { referrer: string; views: number }[];
  devices: { device: string; views: number }[];
  langs: { lang: string; views: number }[];
}

export const getWebStats = (days: number) => rpc<WebStats>("admin_web_stats", { p_days: days });
