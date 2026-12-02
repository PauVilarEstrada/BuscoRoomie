import { tx } from "../../lib/tx";
import { useEffect, useMemo, useState } from "react";

import { CalendarDays, CalendarPlus, Check, MapPin, MessageCircle, X } from "lucide-react";
import Avatar from "../../components/ui/Avatar";
import Button, { ButtonLink } from "../../components/ui/Button";
import PageHeader, { EmptyState } from "../../components/ui/PageHeader";
import { api } from "../../lib/api";
import { respondVisit } from "../../services/visitService";
import type { MiniProfile } from "../../services/chatService";
import { useProfileStore } from "../../stores/profileStore";

interface VisitRow {
  id: string;
  match_id: string;
  proposer_id: string;
  scheduled_at: string;
  note: string | null;
  status: "pending" | "accepted" | "declined";
  other: MiniProfile;
  address: string | null;
}

const VISIT_MINUTES = 45;
const MINUTE_MS = 60_000;
const STATUS_LABEL = { pending: tx("Pendiente"), accepted: tx("Confirmada"), declined: tx("Rechazada") } as const;
const STATUS_TONE = {
  pending: "bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300",
  accepted: "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300",
  declined: "bg-surface-2 text-muted",
} as const;

// Quita separadores de una fecha ISO para iCalendar: casa con "-", ":" y ".000" en "2026-12-01T10:30:00.000Z" (→ "20261201T103000Z"); no casa con "T" ni "Z".
// https://regex101.com/?flavor=javascript&regex=%5B-%3A%5D%7C%5C.%5Cd%7B3%7D&flags=g&testString=2026-12-01T10%3A30%3A00.000Z
const ICS_STRIP = /[-:]|\.\d{3}/g;
const icsDate = (d: Date) => d.toISOString().replace(ICS_STRIP, "");

/** Descarga un .ics para añadir la visita a Google Calendar, Apple Calendar u Outlook. */
function downloadIcs(v: VisitRow) {
  const start = new Date(v.scheduled_at);
  const end = new Date(start.getTime() + VISIT_MINUTES * MINUTE_MS);
  const ics = [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Convivo//Visitas//ES", "BEGIN:VEVENT",
    `UID:${v.id}@convivo`, `DTSTAMP:${icsDate(new Date())}`, `DTSTART:${icsDate(start)}`, `DTEND:${icsDate(end)}`,
    `SUMMARY:${tx("Visita al piso con {{v0}}", { v0: v.other.name })}`,
    `LOCATION:${v.address ?? ""}`,
    `DESCRIPTION:${(v.note ?? tx("Visita acordada en Convivo")).replace(/\n/g, " ")}`, // eslint-disable-line ts-patterns/require-regex-example -- saltos de línea a espacios
    "BEGIN:VALARM", "TRIGGER:-PT1H", "ACTION:DISPLAY", `DESCRIPTION:${tx("Visita en 1 hora")}`, "END:VALARM",
    "END:VEVENT", "END:VCALENDAR",
  ].join("\r\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([ics], { type: "text/calendar" }));
  a.download = "visita-convivo.ics";
  a.click();
  URL.revokeObjectURL(a.href);
}

/** Calendario de visitas: próximas y pasadas, con confirmación y exportación al calendario. */
export default function Visits() {
  const me = useProfileStore((s) => s.profile);
  const [visits, setVisits] = useState<VisitRow[] | null>(null);

  const load = async () => {
    const res = await api.get<{ visits: VisitRow[] }>("/visits").catch(() => ({ visits: [] as VisitRow[] }));
    setVisits(res.visits);
  };

  useEffect(() => {
    void load();
  }, []);

  const { upcoming, past } = useMemo(() => {
    const now = Date.now();
    const list = visits ?? [];
    return {
      upcoming: list.filter((v) => new Date(v.scheduled_at).getTime() >= now && v.status !== "declined"),
      past: list.filter((v) => new Date(v.scheduled_at).getTime() < now || v.status === "declined").reverse(),
    };
  }, [visits]);

  async function answer(v: VisitRow, status: "accepted" | "declined") {
    await respondVisit(v.id, status);
    await load();
  }

  const renderVisit = (v: VisitRow) => {
    const date = new Date(v.scheduled_at);
    const mineToAnswer = v.status === "pending" && v.proposer_id !== me?.id;
    return (
      <li key={v.id} className="card flex gap-4 p-4">
        <div className="w-14 shrink-0 rounded-xl bg-brand-50 py-2 text-center text-brand-700 dark:bg-brand-500/10 dark:text-brand-200">
          <p className="text-xs font-semibold uppercase">{date.toLocaleDateString(undefined, { month: "short" })}</p>
          <p className="text-2xl font-bold leading-tight">{date.getDate()}</p>
          <p className="text-xs">{date.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })}</p>
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <Avatar name={v.other.name} photos={v.other.photos} size="sm" />
            <p className="truncate font-semibold">{v.other.name}</p>
            <span className={`ml-auto rounded-full px-2 py-0.5 text-xs font-semibold ${STATUS_TONE[v.status]}`}>{STATUS_LABEL[v.status]}</span>
          </div>
          {v.address && <p className="mt-1.5 flex items-center gap-1 text-sm text-muted"><MapPin size={14} /> {v.address}</p>}
          {v.note && <p className="mt-1 text-sm text-muted">{v.note}</p>}
          <div className="mt-3 flex flex-wrap gap-2">
            {mineToAnswer && (
              <>
                <Button size="sm" onClick={() => void answer(v, "accepted")}><Check size={15} /> {tx("Confirmar")}</Button>
                <Button size="sm" variant="outline" onClick={() => void answer(v, "declined")}><X size={15} /> {tx("Rechazar")}</Button>
              </>
            )}
            {v.status === "accepted" && <Button size="sm" variant="outline" onClick={() => downloadIcs(v)}><CalendarPlus size={15} /> {tx("Añadir al calendario")}</Button>}
            <ButtonLink to={`/app/messages/${v.match_id}`} size="sm" variant="ghost"><MessageCircle size={15} /> {tx("Chat")}</ButtonLink>
          </div>
        </div>
      </li>
    );
  };

  return (
    <div>
      <PageHeader title={tx("Visitas")} subtitle={tx("Te avisamos el día antes de cada visita confirmada.")} back="/app/messages" backLabel={tx("Mensajes")} />
      {visits === null && <div className="card h-40 animate-pulse" />}
      {visits?.length === 0 && (
        <EmptyState icon={<CalendarDays size={26} />} title={tx("Aún no tienes visitas")} body={tx("Propón una visita desde cualquier chat con el botón del calendario.")} action={<ButtonLink to="/app/messages">{tx("Ir a mensajes")}</ButtonLink>} />
      )}
      {upcoming.length > 0 && (
        <>
          <h2 className="mb-2 text-sm font-semibold text-muted">{tx("Próximas")}</h2>
          <ul className="space-y-3">{upcoming.map(renderVisit)}</ul>
        </>
      )}
      {past.length > 0 && (
        <>
          <h2 className="mb-2 mt-6 text-sm font-semibold text-muted">{tx("Anteriores")}</h2>
          <ul className="space-y-3 opacity-80">{past.map(renderVisit)}</ul>
        </>
      )}
    </div>
  );
}
