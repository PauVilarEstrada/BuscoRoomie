/**
 * Envío de correo transaccional.
 *
 * Sin dependencias ni proveedores obligatorios: si SMTP_URL no está
 * configurado, el correo se escribe en el log del servidor (útil en desarrollo)
 * y la app ofrece alternativas (códigos de recuperación, reset desde el panel
 * de administración). Con SMTP_URL se envía por SMTP directo mediante el
 * módulo smtp.ts propio.
 */
import { env } from "./env.js";
import { sendSmtp } from "./smtp.js";

export interface Mail {
  to: string;
  subject: string;
  text: string;
}

export const isMailConfigured = () => Boolean(env().SMTP_URL);

export async function sendMail(mail: Mail): Promise<void> {
  const { SMTP_URL, MAIL_FROM } = env();
  if (!SMTP_URL) {
    console.info(`[mail] (sin SMTP) Para: ${mail.to} · ${mail.subject}\n${mail.text}`);
    return;
  }
  await sendSmtp(SMTP_URL, MAIL_FROM ?? "Convivo <no-reply@localhost>", mail);
}
