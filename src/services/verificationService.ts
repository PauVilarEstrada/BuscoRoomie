import { api, rpcSafe } from "../lib/api";

/**
 * Verificación por SMS. El flujo real es:
 *  1. request_verification_code('phone') genera un código (5 números + 1 letra,
 *     15 min) en la BD.
 *  2. La Edge Function `send-sms` (Twilio) lo lee y lo envía al teléfono.
 *  3. El usuario lo introduce y verify_code lo valida.
 * Sin proveedor SMS configurado, el paso 2 no se envía (documentado).
 */

export async function requestPhoneCode(): Promise<void> {
  const { error } = await rpcSafe("request_verification_code", { p_purpose: "phone" });
  if (error) throw error;
  // La Edge Function send-sms se encarga del envío real.
}

export async function verifyPhoneCode(code: string): Promise<boolean> {
  const { data, error } = await rpcSafe("verify_code", { p_purpose: "phone", p_code: code });
  if (error) throw error;
  return Boolean(data);
}

/** Reenvía el email de confirmación de cuenta. Devuelve false si no hay servidor de correo. */
export async function resendEmailVerification(): Promise<boolean> {
  const { mailEnabled } = await api.post<{ mailEnabled: boolean }>("/auth/verify-email/resend");
  return mailEnabled;
}
