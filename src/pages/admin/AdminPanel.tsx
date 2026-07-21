import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowLeft, ShieldCheck, Ban, RotateCcw, Check, X, LayoutDashboard, Users, BadgeCheck,
  Flag, Euro, MousePointerClick, MapPin, UserCog, Eye, Activity, LifeBuoy, HelpCircle,
} from "lucide-react";
import Logo from "../../components/ui/Logo";
import Modal from "../../components/ui/Modal";
import Button from "../../components/ui/Button";
import { TextInput, Select, inputClass } from "../../components/ui/forms";
import { BLOCK_REASONS } from "../../lib/labels";
import { LineChart, Donut, BarChart } from "../../components/admin/Charts";
import {
  getOverview, getBlockStats, getBlockDetails, setBan, getPendingIds, reviewId,
  getTimeseries, getDistribution, getIdDocUrl, getTickets, setTicket, banIdentity,
  getBannedIdentities, unbanIdentity, getRevenue, getGeo, getEvents, listAdmins, setAdminByEmail,
  searchUsers, setUserPlan, getUserStats,
  type AdminOverview, type BlockStat, type BlockDetail, type PendingId, type TimePoint,
  type Distribution, type Ticket, type BannedIdentity, type Revenue, type GeoPoint,
  type EventStat, type AdminUser, type AdminUserRow, type AdminUserStats,
} from "../../services/adminService";
import {
  listSupportTickets, setSupportTicket, listFaqGaps,
  type SupportTicket, type SupportStatus, type FaqGap,
} from "../../services/supportService";
import { useProfileStore } from "../../stores/profileStore";
import type { BlockReason } from "../../types/db";

const card = "rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900";

type Section = "resumen" | "usuarios" | "verificaciones" | "denuncias" | "soporte" | "ingresos" | "actividad" | "mapa" | "admins";

const SECTIONS: { id: Section; label: string; icon: typeof Users }[] = [
  { id: "resumen", label: "Resumen", icon: LayoutDashboard },
  { id: "usuarios", label: "Usuarios", icon: Users },
  { id: "verificaciones", label: "Verificaciones", icon: BadgeCheck },
  { id: "denuncias", label: "Denuncias", icon: Flag },
  { id: "soporte", label: "Soporte", icon: LifeBuoy },
  { id: "ingresos", label: "Ingresos", icon: Euro },
  { id: "actividad", label: "Actividad", icon: MousePointerClick },
  { id: "mapa", label: "Conexiones", icon: MapPin },
  { id: "admins", label: "Administradores", icon: UserCog },
];

export default function AdminPanel() {
  const profile = useProfileStore((s) => s.profile);
  const [section, setSection] = useState<Section>("resumen");
  const [error, setError] = useState<string | null>(null);

  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [series, setSeries] = useState<TimePoint[]>([]);
  const [dist, setDist] = useState<Distribution | null>(null);
  const [stats, setStats] = useState<BlockStat[]>([]);
  const [detail, setDetail] = useState<{ stat: BlockStat; rows: BlockDetail[] } | null>(null);
  const [pendingIds, setPendingIds] = useState<PendingId[]>([]);
  const [docUrl, setDocUrl] = useState<string | null>(null);
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [ticket, setTicketOpen] = useState<Ticket | null>(null);
  const [ticketNotes, setTicketNotes] = useState("");
  const [banned, setBanned] = useState<BannedIdentity[]>([]);
  const [revenue, setRevenue] = useState<Revenue | null>(null);
  const [geo, setGeo] = useState<GeoPoint[]>([]);
  const [events, setEvents] = useState<EventStat[]>([]);
  const [admins, setAdmins] = useState<AdminUser[]>([]);
  const [newAdmin, setNewAdmin] = useState("");
  const [adminMsg, setAdminMsg] = useState<string | null>(null);
  const [support, setSupport] = useState<SupportTicket[]>([]);
  const [supportOpen, setSupportOpen] = useState<SupportTicket | null>(null);
  const [supportNotes, setSupportNotes] = useState("");
  const [gaps, setGaps] = useState<FaqGap[]>([]);
  // Buscador de usuarios
  const [userQuery, setUserQuery] = useState("");
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [userDetail, setUserDetail] = useState<AdminUserRow | null>(null);
  const [userStats, setUserStats] = useState<AdminUserStats | null>(null);

  async function runUserSearch(q: string) {
    setUsers(await searchUsers(q).catch(() => []));
  }
  useEffect(() => {
    if (section !== "usuarios") return;
    const t = setTimeout(() => void runUserSearch(userQuery), 250);
    return () => clearTimeout(t);
  }, [userQuery, section]);

  async function openUser(u: AdminUserRow) {
    setUserDetail(u);
    setUserStats(null);
    setUserStats(await getUserStats(u.id).catch(() => null));
  }
  async function changePlan(u: AdminUserRow, plan: string) {
    setUsers((us) => us.map((x) => (x.id === u.id ? { ...x, plan } : x)));
    if (userDetail?.id === u.id) setUserDetail({ ...userDetail, plan });
    await setUserPlan(u.id, plan).catch(() => runUserSearch(userQuery));
  }

  const isRoot = Boolean((profile as { is_root_admin?: boolean } | null)?.is_root_admin);

  async function loadAll() {
    try {
      const [o, ts, d, s, ids, tk, bn, rv, g, ev, ad, sup, gp] = await Promise.all([
        getOverview(), getTimeseries(30), getDistribution(), getBlockStats(),
        getPendingIds().catch(() => []), getTickets().catch(() => []),
        getBannedIdentities().catch(() => []), getRevenue().catch(() => null),
        getGeo(30).catch(() => []), getEvents(30).catch(() => []), listAdmins().catch(() => []),
        listSupportTickets().catch(() => []), listFaqGaps().catch(() => []),
      ]);
      setOverview(o); setSeries(ts); setDist(d); setStats(s); setPendingIds(ids);
      setTickets(tk); setBanned(bn); setRevenue(rv); setGeo(g); setEvents(ev); setAdmins(ad);
      setSupport(sup); setGaps(gp);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error");
    }
  }
  useEffect(() => { void loadAll(); }, []);

  async function decideId(id: string, approve: boolean) {
    setPendingIds((xs) => xs.filter((x) => x.id !== id));
    await reviewId(id, approve).catch(() => {});
  }
  async function openDetail(stat: BlockStat) {
    setDetail({ stat, rows: await getBlockDetails(stat.blocked_id).catch(() => []) });
  }
  async function toggleBan(stat: BlockStat) {
    await setBan(stat.blocked_id, !stat.banned).catch(() => {});
    await loadAll();
    setDetail(null);
  }
  async function saveTicket(status: string) {
    if (!ticket) return;
    await setTicket(ticket.id, status, ticketNotes).catch(() => {});
    setTicketOpen(null); setTicketNotes("");
    await loadAll();
  }
  async function banFull(t: Ticket) {
    await banIdentity(t.reported_id, `Denuncia: ${t.reason}`).catch(() => {});
    setTicketOpen(null);
    await loadAll();
  }
  async function grantAdmin(grant: boolean) {
    setAdminMsg(null);
    try {
      const ok = await setAdminByEmail(newAdmin.trim(), grant);
      setAdminMsg(ok ? (grant ? "Acceso concedido ✓" : "Acceso retirado ✓") : "No existe ningún usuario con ese email");
      setNewAdmin("");
      await loadAll();
    } catch (e) {
      setAdminMsg(e instanceof Error ? e.message : "Error");
    }
  }

  const Metric = ({ label, value, icon: Icon, color = "text-brand-500" }: {
    label: string; value: number | string | undefined; icon?: typeof Users; color?: string;
  }) => (
    <div className={card}>
      {Icon && <Icon size={18} className={`mb-2 ${color}`} />}
      <p className="text-2xl font-extrabold">{value ?? "—"}</p>
      <p className="text-xs text-zinc-500 dark:text-zinc-400">{label}</p>
    </div>
  );

  return (
    <div className="mx-auto min-h-dvh max-w-6xl px-4 py-6">
      <div className="mb-6 flex items-center justify-between">
        <Logo to="/app" />
        <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-3 py-1 text-xs font-bold text-brand-600 dark:bg-brand-500/10 dark:text-brand-400">
          <ShieldCheck size={14} /> {isRoot ? "ADMIN PRINCIPAL" : "ADMIN"}
        </span>
      </div>
      <Link to="/app" className="mb-4 inline-flex items-center gap-1.5 text-sm text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100">
        <ArrowLeft size={16} /> Volver a la app
      </Link>

      <h1 className="mb-4 text-2xl font-bold">Panel de administración</h1>

      {error && (
        <p className="mb-4 rounded-xl bg-red-50 p-4 text-sm text-red-600 dark:bg-red-500/10">
          {error} — ¿Has ejecutado los SQL y marcado tu perfil como admin?
        </p>
      )}

      {/* Navegación por secciones */}
      <div className="mb-6 flex gap-2 overflow-x-auto pb-1">
        {SECTIONS.map(({ id, label, icon: Icon }) => (
          <button key={id} onClick={() => setSection(id)}
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-semibold transition ${
              section === id ? "bg-brand-500 text-white" : "bg-zinc-100 text-zinc-600 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-400"
            }`}>
            <Icon size={16} /> {label}
            {id === "denuncias" && (overview?.open_tickets ?? 0) > 0 && (
              <span className="ml-1 rounded-full bg-red-500 px-1.5 text-[10px] text-white">{overview?.open_tickets}</span>
            )}
            {id === "verificaciones" && pendingIds.length > 0 && (
              <span className="ml-1 rounded-full bg-amber-500 px-1.5 text-[10px] text-white">{pendingIds.length}</span>
            )}
          </button>
        ))}
      </div>

      {/* ---------- RESUMEN ---------- */}
      {section === "resumen" && (
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Metric label="Usuarios" value={overview?.users_total} icon={Users} />
            <Metric label="Activos 24 h" value={overview?.active_24h} icon={Activity} color="text-emerald-500" />
            <Metric label="Activos 7 días" value={overview?.active_7d} icon={Activity} color="text-emerald-500" />
            <Metric label="De pago" value={overview?.premium} icon={Euro} color="text-amber-500" />
            <Metric label="Anuncios" value={overview?.listings} />
            <Metric label="Visitas a anuncios" value={overview?.listing_views} icon={Eye} color="text-sky-500" />
            <Metric label="Matches" value={overview?.matches_total} />
            <Metric label="Mensajes hoy" value={overview?.messages_today} />
            <Metric label="Grupos" value={overview?.groups_total} />
            <Metric label="Reseñas" value={overview?.reviews_total} />
            <Metric label="Denuncias abiertas" value={overview?.open_tickets} icon={Flag} color="text-red-500" />
            <Metric label="Baneados" value={overview?.banned} icon={Ban} color="text-red-500" />
          </div>
          <div className={card}>
            <h2 className="mb-2 text-sm font-semibold text-zinc-500 dark:text-zinc-400">Actividad (30 días)</h2>
            <LineChart data={series as unknown as { day: string; [k: string]: string | number }[]}
              keys={["signups", "matches", "messages", "likes"]} />
          </div>
          {dist && (
            <div className="grid gap-4 md:grid-cols-3">
              <div className={card}><h2 className="mb-3 text-sm font-semibold text-zinc-500">Planes</h2><Donut data={dist.plans} /></div>
              <div className={card}><h2 className="mb-3 text-sm font-semibold text-zinc-500">Verificación</h2><Donut data={dist.verification} /></div>
              <div className={card}><h2 className="mb-3 text-sm font-semibold text-zinc-500">Modalidades</h2><BarChart data={dist.roles} /></div>
            </div>
          )}
        </div>
      )}

      {/* ---------- USUARIOS ---------- */}
      {section === "usuarios" && (
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Metric label="Buscan habitación" value={overview?.seekers} />
            <Metric label="Ofrecen habitación" value={overview?.providers} />
            <Metric label="Grupos" value={overview?.groups} />
            <Metric label="Teléfono verificado" value={overview?.verified_phone} />
          </div>

          {/* Buscador de usuarios + gestión de plan */}
          <div>
            <h2 className="mb-2 text-lg font-bold">Todos los usuarios</h2>
            <TextInput
              value={userQuery}
              onChange={(e) => setUserQuery(e.target.value)}
              placeholder="Buscar por nombre, apellidos, correo o teléfono…"
            />
            <div className="mt-3 overflow-hidden rounded-2xl border border-zinc-200 dark:border-zinc-800">
              {users.length === 0 ? (
                <p className="p-4 text-sm text-zinc-400">
                  {userQuery ? "Sin resultados." : "Escribe para buscar, o deja vacío para ver los últimos registrados."}
                </p>
              ) : (
                <table className="w-full text-sm">
                  <thead className="border-b border-zinc-200 text-left text-xs text-zinc-400 dark:border-zinc-800">
                    <tr>
                      <th className="p-3 font-semibold">Usuario</th>
                      <th className="hidden p-3 font-semibold sm:table-cell">Contacto</th>
                      <th className="p-3 font-semibold">Plan</th>
                    </tr>
                  </thead>
                  <tbody>
                    {users.map((u) => (
                      <tr key={u.id} className="border-b border-zinc-100 last:border-0 dark:border-zinc-800/60">
                        <td className="p-3">
                          <button onClick={() => openUser(u)} className="text-left hover:text-brand-500">
                            <span className="font-semibold">{u.name} {u.last_name ?? ""}</span>
                            {u.is_banned && <span className="ml-2 rounded-full bg-red-100 px-1.5 text-[10px] font-bold text-red-600 dark:bg-red-500/10">BANEADO</span>}
                            {u.is_admin && <span className="ml-1 rounded-full bg-brand-100 px-1.5 text-[10px] font-bold text-brand-600 dark:bg-brand-500/10">ADMIN</span>}
                            <span className="block text-xs text-zinc-400">{u.location} · {u.role ?? "sin modalidad"}</span>
                          </button>
                        </td>
                        <td className="hidden p-3 text-xs text-zinc-400 sm:table-cell">
                          {u.email}<br />{u.phone ?? "sin teléfono"}
                        </td>
                        <td className="p-3">
                          <Select value={u.plan} onChange={(e) => changePlan(u, e.target.value)}>
                            <option value="free">Free</option>
                            <option value="lite">Lite</option>
                            <option value="plus">Plus</option>
                            <option value="pro">Pro</option>
                          </Select>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>

          <h2 className="mt-2 text-lg font-bold">Usuarios más denunciados</h2>
          {stats.length === 0 ? <p className="text-sm text-zinc-400">Sin denuncias. 🎉</p> : (
            <div className="overflow-hidden rounded-2xl border border-zinc-200 dark:border-zinc-800">
              {stats.map((s) => (
                <button key={s.blocked_id} onClick={() => openDetail(s)}
                  className="flex w-full items-center gap-3 border-b border-zinc-100 bg-white px-4 py-3 text-left last:border-0 hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:bg-zinc-800/60">
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">{s.name}
                      {s.banned && <span className="ml-2 rounded-full bg-red-100 px-2 py-0.5 text-[10px] font-bold text-red-600 dark:bg-red-500/10">BANEADO</span>}
                    </p>
                    <p className="truncate text-xs text-zinc-400">{s.reasons.map((r) => BLOCK_REASONS[r as BlockReason] ?? r).join(" · ")}</p>
                  </div>
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-red-50 text-sm font-bold text-red-500 dark:bg-red-500/10">{s.reports}</span>
                </button>
              ))}
            </div>
          )}
          <h2 className="mt-2 text-lg font-bold">Identidades bloqueadas permanentemente</h2>
          {banned.length === 0 ? <p className="text-sm text-zinc-400">Ninguna.</p> : (
            <div className="flex flex-col gap-2">
              {banned.map((b) => (
                <div key={b.id} className={`${card} flex items-center gap-3`}>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">{b.full_name || "Sin nombre"} {!b.active && <span className="text-xs text-emerald-500">(desbloqueado)</span>}</p>
                    <p className="truncate text-xs text-zinc-400">{b.email} · {b.phone ?? "sin teléfono"} · {b.reason}</p>
                  </div>
                  {b.active && (
                    <Button variant="secondary" onClick={async () => { await unbanIdentity(b.id); await loadAll(); }}>
                      <RotateCcw size={16} /> Desbloquear
                    </Button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ---------- VERIFICACIONES ---------- */}
      {section === "verificaciones" && (
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-3 gap-3">
            <Metric label="Teléfono verificado" value={overview?.verified_phone} />
            <Metric label="Identidad verificada" value={overview?.verified_id} />
            <Metric label="Pendientes" value={overview?.pending_ids} color="text-amber-500" />
          </div>
          <h2 className="text-lg font-bold">Solicitudes pendientes</h2>
          {pendingIds.length === 0 ? <p className="text-sm text-zinc-400">No hay verificaciones pendientes.</p> : (
            pendingIds.map((u) => (
              <div key={u.id} className={`${card} flex items-center gap-3`}>
                <span className="grid h-9 w-9 place-items-center rounded-full bg-brand-50 font-bold text-brand-500 dark:bg-brand-500/10">{u.name[0]}</span>
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{u.name}</p>
                  <button onClick={async () => setDocUrl(await getIdDocUrl(u.id))} className="text-xs font-medium text-brand-500 hover:underline">
                    Ver documento de identidad
                  </button>
                </div>
                <button onClick={() => decideId(u.id, true)} aria-label="Aprobar"
                  className="grid h-9 w-9 place-items-center rounded-full text-emerald-500 hover:bg-emerald-50 dark:hover:bg-emerald-500/10"><Check size={18} /></button>
                <button onClick={() => decideId(u.id, false)} aria-label="Rechazar"
                  className="grid h-9 w-9 place-items-center rounded-full text-red-500 hover:bg-red-50 dark:hover:bg-red-500/10"><X size={18} /></button>
              </div>
            ))
          )}
        </div>
      )}

      {/* ---------- DENUNCIAS (TICKETING) ---------- */}
      {section === "denuncias" && (
        <div className="flex flex-col gap-3">
          <h2 className="text-lg font-bold">Tickets de denuncias</h2>
          {tickets.length === 0 ? <p className="text-sm text-zinc-400">No hay denuncias.</p> : (
            tickets.map((t) => (
              <button key={t.id} onClick={() => { setTicketOpen(t); setTicketNotes(t.admin_notes ?? ""); }}
                className={`${card} flex items-center gap-3 text-left transition hover:border-brand-300`}>
                <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${
                  t.status === "open" ? "bg-red-500" : t.status === "in_review" ? "bg-amber-500" : "bg-emerald-500"
                }`} />
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">
                    {t.reported_name} {t.reported_last_name ?? ""}
                    {t.is_banned && <span className="ml-2 rounded-full bg-red-100 px-2 py-0.5 text-[10px] font-bold text-red-600 dark:bg-red-500/10">BANEADO</span>}
                  </p>
                  <p className="truncate text-xs text-zinc-400">
                    {BLOCK_REASONS[t.reason as BlockReason] ?? t.reason} · {t.total_reports} denuncia(s) · {new Date(t.created_at).toLocaleDateString("es-ES")}
                  </p>
                </div>
                <span className="shrink-0 text-xs font-semibold text-zinc-400">{t.status}</span>
              </button>
            ))
          )}
        </div>
      )}

      {/* ---------- SOPORTE ---------- */}
      {section === "soporte" && (
        <div className="flex flex-col gap-6">
          {/* Tickets escalados desde el chatbot */}
          <div>
            <h2 className="mb-1 text-lg font-bold">Tickets de soporte</h2>
            <p className="mb-3 text-sm text-zinc-500 dark:text-zinc-400">
              Consultas que el chatbot no pudo resolver y el usuario escaló al equipo.
            </p>
            <div className="flex flex-col gap-2">
              {support.length === 0 ? (
                <p className={card + " text-sm text-zinc-400"}>No hay tickets pendientes.</p>
              ) : (
                support.map((s) => (
                  <button key={s.id} onClick={() => { setSupportOpen(s); setSupportNotes(s.admin_notes ?? ""); }}
                    className={card + " flex items-center gap-3 text-left transition-colors hover:border-brand-400"}>
                    <span className={[
                      "h-2.5 w-2.5 shrink-0 rounded-full",
                      s.status === "open" ? "bg-red-500"
                        : s.status === "in_review" ? "bg-amber-500"
                        : s.status === "answered" ? "bg-emerald-500" : "bg-zinc-400",
                    ].join(" ")} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold">{s.subject}</p>
                      <p className="truncate text-xs text-zinc-500 dark:text-zinc-400">
                        {s.name ?? "Sin cuenta"} · {s.email} · {s.lang.toUpperCase()} ·{" "}
                        {new Date(s.created_at).toLocaleDateString()}
                      </p>
                    </div>
                    <span className="shrink-0 text-xs font-semibold text-zinc-400">{s.status}</span>
                  </button>
                ))
              )}
            </div>
          </div>

          {/* Preguntas que el chatbot no supo responder */}
          <div>
            <h2 className="mb-1 flex items-center gap-2 text-lg font-bold">
              <HelpCircle size={18} className="text-brand-500" /> Preguntas sin respuesta
            </h2>
            <p className="mb-3 text-sm text-zinc-500 dark:text-zinc-400">
              Lo que más se pregunta y el bot no sabe contestar. Añade estas preguntas a{" "}
              <code className="rounded bg-zinc-100 px-1 text-xs dark:bg-zinc-800">public/faq/qa.*.txt</code>{" "}
              y el bot mejora sin coste alguno.
            </p>
            <div className={card + " overflow-x-auto p-0"}>
              {gaps.length === 0 ? (
                <p className="p-4 text-sm text-zinc-400">Nada por ahora: el bot está respondiendo a todo.</p>
              ) : (
                <table className="w-full text-sm">
                  <thead className="border-b border-zinc-200 text-left text-xs text-zinc-400 dark:border-zinc-800">
                    <tr>
                      <th className="p-3 font-semibold">Pregunta</th>
                      <th className="p-3 font-semibold">Idioma</th>
                      <th className="p-3 text-right font-semibold">Veces</th>
                    </tr>
                  </thead>
                  <tbody>
                    {gaps.map((g, i) => (
                      <tr key={i} className="border-b border-zinc-100 last:border-0 dark:border-zinc-800/60">
                        <td className="p-3">{g.question}</td>
                        <td className="p-3 text-zinc-400">{g.lang.toUpperCase()}</td>
                        <td className="p-3 text-right font-bold text-brand-500">{g.times}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ---------- INGRESOS ---------- */}
      {section === "ingresos" && (
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Metric label="Usuarios de pago" value={revenue?.paying_users} icon={Euro} color="text-amber-500" />
            <Metric label="MRR estimado" value={revenue ? `${revenue.mrr} €` : undefined} />
            <Metric label="ARR estimado" value={revenue ? `${revenue.arr} €` : undefined} />
            <Metric label="Conversión" value={overview && overview.users_total > 0 ? `${Math.round(((revenue?.paying_users ?? 0) / overview.users_total) * 100)}%` : undefined} />
          </div>
          {revenue && (
            <div className={card}>
              <h2 className="mb-3 text-sm font-semibold text-zinc-500 dark:text-zinc-400">Suscripciones por tipo</h2>
              <BarChart data={[
                { key: "Plus mes", value: revenue.plus_monthly },
                { key: "Plus año", value: revenue.plus_annual },
                { key: "Pro mes", value: revenue.pro_monthly },
                { key: "Pro año", value: revenue.pro_annual },
              ]} />
            </div>
          )}
          <p className="text-xs text-zinc-400">
            Estimación a partir de los planes activos (Plus 2,99 €/mes o 29,99 €/año · Pro 4,99 €/mes o 49,99 €/año).
            Los cobros reales los verás en Stripe cuando esté conectado.
          </p>
        </div>
      )}

      {/* ---------- ACTIVIDAD / CLICKS ---------- */}
      {section === "actividad" && (
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Metric label="Swipes hoy" value={overview?.swipes_today} />
            <Metric label="Likes desde Match" value={overview?.swipes_match} />
            <Metric label="Likes desde Feed" value={overview?.swipes_feed} />
            <Metric label="Sesiones 7 días" value={overview?.sessions_7d} />
          </div>
          <div className={card}>
            <h2 className="mb-3 text-sm font-semibold text-zinc-500 dark:text-zinc-400">Eventos y clicks (30 días)</h2>
            {events.length === 0 ? <p className="text-sm text-zinc-400">Sin eventos registrados todavía.</p> : (
              <table className="w-full text-sm">
                <thead><tr className="text-xs text-zinc-400"><th className="py-1 text-left">Tipo</th><th className="text-left">Elemento</th><th className="text-right">Total</th></tr></thead>
                <tbody>
                  {events.map((e, i) => (
                    <tr key={i} className="border-t border-zinc-100 dark:border-zinc-800">
                      <td className="py-1.5 font-medium">{e.type}</td>
                      <td className="text-zinc-500">{e.target}</td>
                      <td className="text-right font-bold">{e.total}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* ---------- MAPA DE CONEXIONES ---------- */}
      {section === "mapa" && (
        <div className="flex flex-col gap-4">
          <div className={card}>
            <h2 className="mb-3 text-sm font-semibold text-zinc-500 dark:text-zinc-400">Conexiones por ciudad (30 días)</h2>
            {geo.length === 0 ? <p className="text-sm text-zinc-400">Sin conexiones registradas todavía.</p> : (
              <>
                <BarChart data={geo.slice(0, 8).map((g) => ({ key: g.city, value: g.sessions }))} />
                <table className="mt-4 w-full text-sm">
                  <thead><tr className="text-xs text-zinc-400"><th className="py-1 text-left">Ciudad</th><th className="text-right">Sesiones</th><th className="text-right">Usuarios</th></tr></thead>
                  <tbody>
                    {geo.map((g, i) => (
                      <tr key={i} className="border-t border-zinc-100 dark:border-zinc-800">
                        <td className="py-1.5 font-medium">{g.city}{g.country ? ` (${g.country})` : ""}</td>
                        <td className="text-right">{g.sessions}</td>
                        <td className="text-right text-zinc-500">{g.users}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </>
            )}
          </div>
        </div>
      )}

      {/* ---------- ADMINISTRADORES ---------- */}
      {section === "admins" && (
        <div className="flex flex-col gap-4">
          <h2 className="text-lg font-bold">Acceso al panel</h2>
          {admins.map((a) => (
            <div key={a.id} className={`${card} flex items-center gap-3`}>
              <span className="grid h-9 w-9 place-items-center rounded-full bg-brand-50 font-bold text-brand-500 dark:bg-brand-500/10">{a.name?.[0] ?? "?"}</span>
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{a.name} {a.is_root && <span className="ml-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-600 dark:bg-amber-500/15">PRINCIPAL</span>}</p>
                <p className="truncate text-xs text-zinc-400">{a.email}</p>
              </div>
            </div>
          ))}

          {isRoot ? (
            <div className={card}>
              <h3 className="mb-2 text-sm font-semibold">Dar o quitar acceso</h3>
              <p className="mb-3 text-xs text-zinc-400">Introduce el email de un usuario ya registrado.</p>
              <TextInput placeholder="email@ejemplo.com" value={newAdmin} onChange={(e) => setNewAdmin(e.target.value)} />
              {adminMsg && <p className="mt-2 text-sm text-brand-500">{adminMsg}</p>}
              <div className="mt-3 flex gap-2">
                <Button className="flex-1" disabled={!newAdmin.trim()} onClick={() => grantAdmin(true)}>Dar acceso</Button>
                <Button variant="secondary" className="flex-1" disabled={!newAdmin.trim()} onClick={() => grantAdmin(false)}>Quitar acceso</Button>
              </div>
            </div>
          ) : (
            <p className="text-sm text-zinc-400">Solo el administrador principal puede gestionar los accesos al panel.</p>
          )}
        </div>
      )}

      {/* ---------- MODALES ---------- */}
      <Modal open={docUrl !== null} onClose={() => setDocUrl(null)}>
        <h2 className="mb-3 text-lg font-bold">Documento de identidad</h2>
        {docUrl && (docUrl.includes(".pdf")
          ? <iframe src={docUrl} title="Documento" className="h-[60vh] w-full rounded-xl" />
          : <img src={docUrl} alt="Documento" className="max-h-[60vh] w-full rounded-xl object-contain" />)}
        <Button className="mt-4 w-full" onClick={() => setDocUrl(null)}>Cerrar</Button>
      </Modal>

      {/* Ticket de denuncia */}
      <Modal open={ticket !== null} onClose={() => setTicketOpen(null)}>
        {ticket && (
          <>
            <h2 className="text-lg font-bold">{ticket.reported_name} {ticket.reported_last_name ?? ""}</h2>
            <div className="mt-3 rounded-xl bg-zinc-50 p-3 text-sm dark:bg-zinc-800/50">
              <p><strong>Motivo:</strong> {BLOCK_REASONS[ticket.reason as BlockReason] ?? ticket.reason}</p>
              {ticket.details && <p className="mt-1 text-zinc-500">"{ticket.details}"</p>}
              <p className="mt-2 text-xs text-zinc-400">
                Email: {ticket.reported_email ?? "—"} · Tel.: {ticket.reported_phone ?? "—"}
                {ticket.id_doc_path ? " · DNI subido" : " · sin DNI"}
              </p>
              <p className="text-xs text-zinc-400">Denuncias totales: {ticket.total_reports}</p>
            </div>
            {ticket.id_doc_path && (
              <button onClick={async () => setDocUrl(await getIdDocUrl(ticket.reported_id))}
                className="mt-2 text-sm font-medium text-brand-500 hover:underline">Ver documento de identidad</button>
            )}
            <textarea rows={2} value={ticketNotes} onChange={(e) => setTicketNotes(e.target.value)}
              placeholder="Notas internas" className={`${inputClass} mt-3`} />
            <div className="mt-3 flex flex-wrap gap-2">
              <Select value={ticket.status} onChange={(e) => saveTicket(e.target.value)}>
                <option value="open">Abierta</option>
                <option value="in_review">En revisión</option>
                <option value="resolved">Resuelta</option>
                <option value="dismissed">Descartada</option>
              </Select>
            </div>
            <div className="mt-4 flex gap-2">
              <Button variant="secondary" className="flex-1" onClick={() => saveTicket(ticket.status)}>Guardar notas</Button>
              <Button className="flex-1 !bg-red-500 hover:!bg-red-600" onClick={() => banFull(ticket)}>
                <Ban size={16} /> Bloquear identidad
              </Button>
            </div>
            <p className="mt-2 text-[11px] text-zinc-400">
              El bloqueo permanente veta email, teléfono, DNI y nombre hasta que tú lo levantes desde Usuarios.
            </p>
          </>
        )}
      </Modal>

      {/* Detalle de usuario con estadísticas */}
      <Modal open={userDetail !== null} onClose={() => setUserDetail(null)}>
        {userDetail && (
          <>
            <h2 className="text-lg font-bold">
              {userDetail.name} {userDetail.last_name ?? ""}
            </h2>
            <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
              {userDetail.email} · {userDetail.phone ?? "sin teléfono"}
            </p>
            <p className="text-xs text-zinc-400">
              {userDetail.location} · {userDetail.role ?? "sin modalidad"} · alta {new Date(userDetail.created_at).toLocaleDateString()}
              {userDetail.rating_count ? ` · ⭐ ${(userDetail.rating_avg ?? 0).toFixed(1)} (${userDetail.rating_count})` : ""}
            </p>

            {/* Cambiar plan */}
            <div className="mt-4 flex items-center gap-2">
              <span className="text-sm font-semibold">Plan:</span>
              <Select value={userDetail.plan} onChange={(e) => changePlan(userDetail, e.target.value)} className="max-w-[140px]">
                <option value="free">Free</option>
                <option value="lite">Lite</option>
                <option value="plus">Plus</option>
                <option value="pro">Pro</option>
              </Select>
            </div>

            {/* Estadísticas */}
            {userStats ? (
              <div className="mt-4 grid grid-cols-3 gap-2">
                {([
                  ["Likes dados", userStats.likes_given],
                  ["Super Likes", userStats.super_likes],
                  ["Matches", userStats.matches],
                  ["Mensajes", userStats.messages],
                  ["Visitas a su perfil", userStats.profile_visits],
                  ["Fotos", userStats.photos],
                  ["Reseñas", userStats.reviews],
                ] as [string, number][]).map(([label, val]) => (
                  <div key={label} className="rounded-xl bg-zinc-50 p-3 text-center dark:bg-zinc-800/60">
                    <p className="text-xl font-extrabold text-brand-500">{val}</p>
                    <p className="text-[11px] text-zinc-400">{label}</p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="mt-4 text-sm text-zinc-400">Cargando estadísticas…</p>
            )}

            <Link to={`/u/${userDetail.id}`} onClick={() => setUserDetail(null)}
              className="mt-4 block text-center text-sm font-semibold text-brand-500 hover:underline">
              Ver perfil público
            </Link>
          </>
        )}
      </Modal>

      {/* Ticket de soporte */}
      <Modal open={supportOpen !== null} onClose={() => setSupportOpen(null)}>
        {supportOpen && (
          <>
            <h2 className="text-lg font-bold">{supportOpen.subject}</h2>
            <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
              {supportOpen.name ?? "Sin cuenta"} · {supportOpen.email} ·{" "}
              {supportOpen.lang.toUpperCase()} · {new Date(supportOpen.created_at).toLocaleString()}
            </p>

            <div className="mt-4 max-h-48 overflow-y-auto rounded-xl bg-zinc-50 p-3 text-sm whitespace-pre-wrap dark:bg-zinc-800/60">
              {supportOpen.message}
            </div>

            {supportOpen.bot_context && (
              <>
                <p className="mt-4 text-xs font-semibold text-zinc-400">Lo que preguntó al chatbot</p>
                <div className="mt-1 max-h-32 overflow-y-auto rounded-xl bg-zinc-50 p-3 text-xs whitespace-pre-wrap text-zinc-500 dark:bg-zinc-800/60 dark:text-zinc-400">
                  {supportOpen.bot_context}
                </div>
              </>
            )}

            <textarea
              rows={3}
              value={supportNotes}
              onChange={(e) => setSupportNotes(e.target.value)}
              placeholder="Notas internas…"
              className={inputClass + " mt-4"}
            />

            <div className="mt-4 flex flex-wrap gap-2">
              {(["in_review", "answered", "closed"] as SupportStatus[]).map((st) => (
                <Button key={st} variant="secondary" className="flex-1"
                  onClick={async () => {
                    await setSupportTicket(supportOpen.id, st, supportNotes).catch(() => {});
                    setSupportOpen(null); setSupportNotes("");
                    setSupport(await listSupportTickets().catch(() => []));
                  }}>
                  {st === "in_review" ? "En revisión" : st === "answered" ? "Respondido" : "Cerrar"}
                </Button>
              ))}
            </div>

            <a href={`mailto:${supportOpen.email}?subject=Re: ${encodeURIComponent(supportOpen.subject)}`}
              className="mt-3 block text-center text-sm font-semibold text-brand-500 hover:underline">
              Responder por correo
            </a>
          </>
        )}
      </Modal>

      {/* Detalle de bloqueos */}
      <Modal open={detail !== null} onClose={() => setDetail(null)}>
        {detail && (
          <>
            <h2 className="text-lg font-bold">{detail.stat.name}</h2>
            <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">{detail.stat.reports} denuncia(s)</p>
            <div className="mt-4 max-h-64 overflow-y-auto rounded-xl bg-zinc-50 p-3 dark:bg-zinc-800/60">
              {detail.rows.map((r, i) => (
                <div key={i} className="border-b border-zinc-200 py-2 text-sm last:border-0 dark:border-zinc-700">
                  <p className="font-semibold">{BLOCK_REASONS[r.reason as BlockReason] ?? r.reason}</p>
                  {r.details && <p className="text-zinc-500 dark:text-zinc-400">"{r.details}"</p>}
                </div>
              ))}
            </div>
            <div className="mt-5 flex gap-3">
              <Button variant="secondary" className="flex-1" onClick={() => setDetail(null)}>Cerrar</Button>
              <Button className={`flex-1 ${detail.stat.banned ? "" : "!bg-red-500 hover:!bg-red-600"}`} onClick={() => toggleBan(detail.stat)}>
                {detail.stat.banned ? <RotateCcw size={16} /> : <Ban size={16} />}
                {detail.stat.banned ? "Quitar baneo" : "Banear"}
              </Button>
            </div>
          </>
        )}
      </Modal>
    </div>
  );
}
