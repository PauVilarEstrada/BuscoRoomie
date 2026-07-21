/**
 * Código de verificación de BuscoRoomie.
 *
 * Especificación:
 *  - 6 caracteres: 5 números + 1 letra, en orden aleatorio.
 *  - Números del 1 al 9 (se excluye el 0 para no confundir con la O).
 *  - Letras A-Z excluyendo O, Ñ y Ç (caracteres que se confunden).
 *  - Caduca a los 15 minutos de crearse.
 *
 * La emisión "oficial" la hace el servidor (SQL `gen_code()` +
 * `request_verification_code`), para que el código viaje por SMS/email y no
 * sea legible por el cliente. Esta versión en cliente sirve para pruebas y
 * para validar el formato introducido por el usuario.
 */

export const CODE_TTL_MS = 15 * 60 * 1000; // 15 minutos

const DIGITS = "123456789"; // sin 0
const LETTERS = "ABCDEFGHIJKLMNPQRSTUVWXYZ".replace("O", ""); // sin O (Ñ/Ç no están en A-Z)

function pick(chars: string): string {
  return chars[Math.floor(Math.random() * chars.length)];
}

function shuffle<T>(arr: T[]): T[] {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/** Genera un código válido (5 números + 1 letra, orden aleatorio). */
export function generateCode(): string {
  const chars = [pick(LETTERS)];
  for (let i = 0; i < 5; i++) chars.push(pick(DIGITS));
  return shuffle(chars).join("");
}

/** Objeto código + caducidad, para flujos que lo guardan en memoria. */
export function createCode(): { code: string; expiresAt: number } {
  return { code: generateCode(), expiresAt: Date.now() + CODE_TTL_MS };
}

/** Comprueba que un texto cumple el formato (6 chars, 5 dígitos 1-9 + 1 letra válida). */
export function isValidFormat(input: string): boolean {
  const s = input.trim().toUpperCase();
  if (s.length !== 6) return false;
  let digits = 0;
  let letters = 0;
  for (const ch of s) {
    if (DIGITS.includes(ch)) digits++;
    else if (LETTERS.includes(ch)) letters++;
    else return false; // carácter no permitido (incluye 0, O, Ñ, Ç)
  }
  return digits === 5 && letters === 1;
}

/** Valida un código introducido contra el emitido, respetando la caducidad. */
export function checkCode(input: string, issued: { code: string; expiresAt: number }): boolean {
  if (Date.now() > issued.expiresAt) return false;
  return input.trim().toUpperCase() === issued.code.toUpperCase();
}
