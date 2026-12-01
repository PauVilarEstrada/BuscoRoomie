/**
 * Política de contraseñas (alineada con NIST SP 800-63B): longitud mínima,
 * sin reglas de composición arbitrarias, y rechazo de contraseñas obvias.
 */
export const PASSWORD_MIN = 10;
export const PASSWORD_MAX = 128;
const MIN_LOCAL_PART = 3;
const MIN_DISTINCT_CHARS = 4;

const COMMON = new Set([
  "1234567890", "12345678910", "0123456789", "contraseña", "contrasena", "password", "password1",
  "password123", "qwertyuiop", "qwerty1234", "asdfghjkl", "iloveyou12", "1q2w3e4r5t", "abcdefghij",
  "aaaaaaaaaa", "1111111111", "admin12345", "administrador", "bienvenido", "123456789a",
  "convivo123", "buscoroomie", "teamo12345", "barcelona1", "madrid1234", "realmadrid", "fcbarcelona",
]);

/** Devuelve el motivo del rechazo, o null si la contraseña es aceptable. */
export function passwordProblem(password: string, email?: string): string | null {
  if (password.length < PASSWORD_MIN) return `La contraseña debe tener al menos ${PASSWORD_MIN} caracteres.`;
  if (password.length > PASSWORD_MAX) return `La contraseña no puede superar ${PASSWORD_MAX} caracteres.`;
  const lower = password.toLowerCase();
  if (COMMON.has(lower)) return "Esa contraseña es demasiado común. Elige otra.";
  if (new Set(lower).size < MIN_DISTINCT_CHARS) return "La contraseña repite demasiado los mismos caracteres.";
  const local = email?.split("@")[0]?.toLowerCase() ?? "";
  if (local.length >= MIN_LOCAL_PART && lower.includes(local)) return "La contraseña no puede contener tu email.";
  return null;
}
