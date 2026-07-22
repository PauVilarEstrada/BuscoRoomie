import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { AnimatePresence, motion } from "framer-motion";
import { Calendar, ChevronLeft, ChevronRight } from "lucide-react";
import { inputClass } from "./forms";

/*
 * Selector de fecha moderno (sin el input nativo del sistema, que se ve
 * anticuado y distinto en cada navegador). Abre un calendario propio con
 * navegación por mes y saltos rápidos de mes/año (clave para la fecha de
 * nacimiento). Todo localizado con el idioma activo, con modo oscuro y RTL.
 *
 * API compatible con el uso anterior: value es un string ISO "yyyy-mm-dd"
 * y onChange devuelve ese mismo formato.
 */
export interface DatePickerProps {
  value: string;
  onChange: (isoDate: string) => void;
  /** Límite inferior ISO "yyyy-mm-dd" (fechas anteriores se desactivan). */
  min?: string;
  /** Límite superior ISO "yyyy-mm-dd" (fechas posteriores se desactivan). */
  max?: string;
  required?: boolean;
  placeholder?: string;
  id?: string;
  className?: string;
}

/** "yyyy-mm-dd" → Date local (evita el desfase de zona horaria de new Date(str)). */
function parseISO(s?: string): Date | null {
  if (!s) return null;
  const [y, m, d] = s.split("-").map(Number);
  if (!y || !m || !d) return null;
  const date = new Date(y, m - 1, d);
  return isNaN(date.getTime()) ? null : date;
}

/** Date → "yyyy-mm-dd" en horario local. */
function toISO(d: Date): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function startOfDay(d: Date): number {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}

export default function DatePicker({
  value,
  onChange,
  min,
  max,
  required,
  placeholder,
  id,
  className,
}: DatePickerProps) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language || "es";
  const selected = parseISO(value);
  const minDate = parseISO(min);
  const maxDate = parseISO(max);

  const [open, setOpen] = useState(false);
  // Mes que se está viendo en el calendario (independiente de la selección).
  const [view, setView] = useState<Date>(() => selected ?? maxDate ?? new Date());
  const rootRef = useRef<HTMLDivElement>(null);

  // Al abrir, colócate en el mes de la fecha elegida (o en el límite superior).
  useEffect(() => {
    if (open) setView(selected ?? maxDate ?? new Date());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // Cerrar al hacer clic fuera o con Escape.
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const fmtLong = useMemo(
    () => new Intl.DateTimeFormat(lang, { day: "numeric", month: "long", year: "numeric" }),
    [lang],
  );
  const fmtMonth = useMemo(() => new Intl.DateTimeFormat(lang, { month: "long" }), [lang]);

  // Nombres de los días de la semana empezando en lunes, en el idioma activo.
  const weekdays = useMemo(() => {
    const fmt = new Intl.DateTimeFormat(lang, { weekday: "short" });
    // 2024-01-01 fue lunes: generamos lun..dom.
    return Array.from({ length: 7 }, (_, i) => fmt.format(new Date(2024, 0, 1 + i)));
  }, [lang]);

  const monthNames = useMemo(
    () => Array.from({ length: 12 }, (_, m) => fmtMonth.format(new Date(2024, m, 1))),
    [fmtMonth],
  );

  // Rango de años para el desplegable (respeta min/max si existen).
  const years = useMemo(() => {
    const now = new Date().getFullYear();
    const first = minDate ? minDate.getFullYear() : now - 100;
    const last = maxDate ? maxDate.getFullYear() : now + 10;
    const out: number[] = [];
    for (let y = last; y >= first; y--) out.push(y);
    return out;
  }, [min, max]);

  // Matriz de días del mes visible, con relleno para empezar en lunes.
  const grid = useMemo(() => {
    const y = view.getFullYear();
    const m = view.getMonth();
    const firstDay = new Date(y, m, 1);
    // getDay(): 0=domingo..6=sábado → offset con la semana empezando en lunes.
    const offset = (firstDay.getDay() + 6) % 7;
    const daysInMonth = new Date(y, m + 1, 0).getDate();
    const cells: (Date | null)[] = [];
    for (let i = 0; i < offset; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) cells.push(new Date(y, m, d));
    while (cells.length % 7 !== 0) cells.push(null);
    return cells;
  }, [view]);

  const disabled = (d: Date) => {
    if (minDate && startOfDay(d) < startOfDay(minDate)) return true;
    if (maxDate && startOfDay(d) > startOfDay(maxDate)) return true;
    return false;
  };

  const pick = (d: Date) => {
    if (disabled(d)) return;
    onChange(toISO(d));
    setOpen(false);
  };

  const shiftMonth = (delta: number) =>
    setView((v) => new Date(v.getFullYear(), v.getMonth() + delta, 1));

  const todayISO = toISO(new Date());

  return (
    <div ref={rootRef} className={`relative ${className ?? ""}`}>
      {/* Campo que abre el calendario. Muestra la fecha formateada. */}
      <button
        type="button"
        id={id}
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="dialog"
        aria-expanded={open}
        className={`${inputClass} flex items-center justify-between gap-2 text-left ${
          selected ? "" : "text-zinc-400"
        }`}
      >
        <span className="truncate">
          {selected ? fmtLong.format(selected) : placeholder ?? t("date.placeholder", "Selecciona una fecha")}
        </span>
        <Calendar size={18} className="shrink-0 text-zinc-400" />
      </button>

      {/* Campo oculto para conservar la validación nativa de formularios. */}
      {required && (
        <input
          tabIndex={-1}
          aria-hidden
          required
          value={value}
          onChange={() => {}}
          className="pointer-events-none absolute h-0 w-0 opacity-0"
        />
      )}

      <AnimatePresence>
        {open && (
          <motion.div
            role="dialog"
            initial={{ opacity: 0, y: -6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.98 }}
            transition={{ duration: 0.14 }}
            className="absolute z-50 mt-2 w-[19rem] max-w-[calc(100vw-2rem)] rounded-2xl border border-zinc-200 bg-white p-3 shadow-xl dark:border-zinc-700 dark:bg-zinc-900"
          >
            {/* Cabecera: mes + año como desplegables, con flechas de navegación. */}
            <div className="mb-2 flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => shiftMonth(-1)}
                aria-label={t("date.prevMonth", "Mes anterior")}
                className="rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                <ChevronLeft size={18} className="rtl:rotate-180" />
              </button>

              <div className="flex flex-1 items-center gap-1.5">
                <select
                  value={view.getMonth()}
                  onChange={(e) => setView(new Date(view.getFullYear(), Number(e.target.value), 1))}
                  aria-label={t("date.month", "Mes")}
                  className="min-w-0 flex-1 rounded-lg bg-transparent px-1.5 py-1 text-sm font-semibold capitalize outline-none hover:bg-zinc-100 dark:hover:bg-zinc-800"
                >
                  {monthNames.map((name, m) => (
                    <option key={m} value={m} className="capitalize">
                      {name}
                    </option>
                  ))}
                </select>
                <select
                  value={view.getFullYear()}
                  onChange={(e) => setView(new Date(Number(e.target.value), view.getMonth(), 1))}
                  aria-label={t("date.year", "Año")}
                  className="rounded-lg bg-transparent px-1.5 py-1 text-sm font-semibold outline-none hover:bg-zinc-100 dark:hover:bg-zinc-800"
                >
                  {years.map((y) => (
                    <option key={y} value={y}>
                      {y}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="button"
                onClick={() => shiftMonth(1)}
                aria-label={t("date.nextMonth", "Mes siguiente")}
                className="rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                <ChevronRight size={18} className="rtl:rotate-180" />
              </button>
            </div>

            {/* Días de la semana. */}
            <div className="mb-1 grid grid-cols-7 text-center text-[0.7rem] font-medium uppercase text-zinc-400">
              {weekdays.map((w, i) => (
                <span key={i} className="py-1">
                  {w}
                </span>
              ))}
            </div>

            {/* Rejilla de días. */}
            <div className="grid grid-cols-7 gap-0.5">
              {grid.map((d, i) => {
                if (!d) return <span key={i} />;
                const iso = toISO(d);
                const isSelected = value === iso;
                const isToday = todayISO === iso;
                const off = disabled(d);
                return (
                  <button
                    key={i}
                    type="button"
                    disabled={off}
                    onClick={() => pick(d)}
                    className={`flex h-9 items-center justify-center rounded-lg text-sm transition ${
                      isSelected
                        ? "bg-brand-500 font-semibold text-white"
                        : off
                          ? "cursor-not-allowed text-zinc-300 dark:text-zinc-700"
                          : `hover:bg-brand-50 dark:hover:bg-brand-500/10 ${
                              isToday ? "font-semibold text-brand-600 dark:text-brand-400" : ""
                            }`
                    }`}
                  >
                    {d.getDate()}
                  </button>
                );
              })}
            </div>

            {/* Accesos rápidos. */}
            <div className="mt-2 flex items-center justify-between border-t border-zinc-100 pt-2 dark:border-zinc-800">
              <button
                type="button"
                onClick={() => {
                  const today = new Date();
                  if (!disabled(today)) pick(today);
                  else setView(today);
                }}
                className="rounded-lg px-2 py-1 text-xs font-medium text-brand-600 hover:bg-brand-50 dark:text-brand-400 dark:hover:bg-brand-500/10"
              >
                {t("date.today", "Hoy")}
              </button>
              {value && (
                <button
                  type="button"
                  onClick={() => {
                    onChange("");
                    setOpen(false);
                  }}
                  className="rounded-lg px-2 py-1 text-xs font-medium text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                >
                  {t("date.clear", "Borrar")}
                </button>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
