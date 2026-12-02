import { tx } from "./tx";
/** Utilidades de fecha para el chat y las listas. */

const DAY_MS = 86_400_000;
const WEEK_DAYS = 7;

const sameDay = (a: Date, b: Date) =>
  a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

export function timeOf(iso: string, locale?: string): string {
  return new Date(iso).toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" });
}

/** "Hoy", "Ayer", "lunes" o "12 mar 2026" para separadores del chat. */
export function dayLabel(iso: string, locale?: string): string {
  const d = new Date(iso);
  const now = new Date();
  if (sameDay(d, now)) return tx("Hoy");
  if (sameDay(d, new Date(now.getTime() - DAY_MS))) return tx("Ayer");
  if (now.getTime() - d.getTime() < WEEK_DAYS * DAY_MS) return d.toLocaleDateString(locale, { weekday: "long" });
  return d.toLocaleDateString(locale, { day: "numeric", month: "short", year: "numeric" });
}

/** Hora si es hoy, día de la semana si es esta semana, fecha corta si no (bandeja de entrada). */
export function shortStamp(iso: string, locale?: string): string {
  const d = new Date(iso);
  const now = new Date();
  if (sameDay(d, now)) return timeOf(iso, locale);
  if (now.getTime() - d.getTime() < WEEK_DAYS * DAY_MS) return d.toLocaleDateString(locale, { weekday: "short" });
  return d.toLocaleDateString(locale, { day: "numeric", month: "short" });
}

export const isSameDay = (a: string, b: string) => sameDay(new Date(a), new Date(b));
