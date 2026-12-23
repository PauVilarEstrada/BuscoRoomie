import { api, rpcSafe } from "../lib/api";

export interface AdminOverview {
  users_total: number;
  seekers: number;
  providers: number;
  groups: number;
  banned: number;
  premium: number;
  verified_phone: number;
  verified_id: number;
  pending_ids: number;
  active_24h: number;
  active_7d: number;
  swipes_today: number;
  swipes_feed: number;
  swipes_match: number;
  matches_total: number;
  messages_today: number;
  blocks_total: number;
  open_tickets: number;
  listings: number;
  listing_views: number;
  groups_total: number;
  reviews_total: number;
  sessions_7d: number;
}

export interface BlockStat {
  blocked_id: string;
  name: string;
  reports: number;
  reasons: string[];
  banned: boolean;
  last_report: string;
}

export interface BlockDetail {
  reason: string;
  details: string | null;
  created_at: string;
}

export async function getOverview(): Promise<AdminOverview> {
  const { data, error } = await rpcSafe("admin_overview");
  if (error) throw error;
  return data as AdminOverview;
}

export async function getBlockStats(): Promise<BlockStat[]> {
  const { data, error } = await rpcSafe("admin_block_stats");
  if (error) throw error;
  return (data as BlockStat[]) ?? [];
}

export async function getBlockDetails(target: string): Promise<BlockDetail[]> {
  const { data, error } = await rpcSafe("admin_block_details", { target });
  if (error) throw error;
  return (data as BlockDetail[]) ?? [];
}

export async function setBan(target: string, banned: boolean) {
  const { error } = await rpcSafe("admin_set_ban", { target, banned });
  if (error) throw error;
}

export interface TimePoint { day: string; signups: number; matches: number; messages: number; likes: number }
export interface Distribution {
  plans: { key: string; value: number }[];
  roles: { key: string; value: number }[];
  verification: { key: string; value: number }[];
}

export async function getTimeseries(days = 30): Promise<TimePoint[]> {
  const { data } = await rpcSafe("admin_timeseries", { p_days: days });
  return (data as TimePoint[]) ?? [];
}

export async function getDistribution(): Promise<Distribution> {
  const { data } = await rpcSafe("admin_distribution");
  return (data as Distribution) ?? { plans: [], roles: [], verification: [] };
}

/** URL firmada para ver el documento de identidad desde el panel. */
export async function getIdDocUrl(userId: string): Promise<string | null> {
  const res = await api.get<{ url: string }>(`/admin/id-doc/${userId}`).catch(() => null);
  return res?.url ?? null;
}

/** Enlace de restablecimiento de contraseña para un usuario (sin servidor de correo). */
export async function getResetLink(userId: string): Promise<string> {
  const { url } = await api.post<{ url: string }>(`/admin/users/${userId}/reset-link`);
  return url;
}

export async function unlockUser(userId: string) {
  await api.post(`/admin/users/${userId}/unlock`);
}

export async function logoutUserEverywhere(userId: string) {
  await api.post(`/admin/users/${userId}/logout-all`);
}

export interface AuditEntry {
  id: number; event: string; ip: string | null; user_agent: string | null;
  meta: Record<string, unknown>; created_at: string; email: string | null;
}

export async function getAuditLog(event?: string): Promise<AuditEntry[]> {
  const { events } = await api.get<{ events: AuditEntry[] }>(`/admin/audit${event ? `?event=${event}` : ""}`);
  return events;
}

// ---------- Ticketing de denuncias ----------
export interface Ticket {
  id: string; reason: string; details: string | null; status: string; admin_notes: string | null;
  created_at: string; reported_id: string; reported_name: string; reported_last_name: string | null;
  reported_phone: string | null; reported_email: string | null; is_banned: boolean;
  id_doc_path: string | null; total_reports: number; reporter_name: string | null;
}

export async function getTickets(status?: string): Promise<Ticket[]> {
  const { data } = await rpcSafe("admin_tickets", { p_status: status ?? null });
  return (data as Ticket[]) ?? [];
}

export async function setTicket(id: string, status: string, notes: string) {
  const { error } = await rpcSafe("admin_set_ticket", { p_report: id, p_status: status, p_notes: notes || null });
  if (error) throw error;
}

// ---------- Baneos permanentes por identidad ----------
export async function banIdentity(userId: string, reason: string) {
  const { error } = await rpcSafe("admin_ban_identity", { p_user: userId, p_reason: reason });
  if (error) throw error;
}

export interface BannedIdentity {
  id: string; user_id: string | null; email: string | null; phone: string | null;
  full_name: string | null; reason: string | null; active: boolean; banned_at: string;
}

export async function getBannedIdentities(): Promise<BannedIdentity[]> {
  const { banned } = await api.get<{ banned: BannedIdentity[] }>("/admin/banned");
  return banned;
}

export async function unbanIdentity(banId: string) {
  const { error } = await rpcSafe("admin_unban_identity", { p_ban: banId });
  if (error) throw error;
}

// ---------- Ingresos, geo y eventos ----------
export interface Revenue {
  plus_monthly: number; plus_annual: number; pro_monthly: number; pro_annual: number;
  mrr: number; arr: number; paying_users: number;
}
export async function getRevenue(): Promise<Revenue | null> {
  const { data } = await rpcSafe("admin_revenue");
  return (data as Revenue) ?? null;
}

export interface GeoPoint { city: string; country: string; lat: number | null; lng: number | null; sessions: number; users: number }
export async function getGeo(days = 30): Promise<GeoPoint[]> {
  const { data } = await rpcSafe("admin_geo", { p_days: days });
  return (data as GeoPoint[]) ?? [];
}

export interface EventStat { type: string; target: string; total: number }
export async function getEvents(days = 30): Promise<EventStat[]> {
  const { data } = await rpcSafe("admin_events", { p_days: days });
  return (data as EventStat[]) ?? [];
}

// ---------- Gestión de administradores (solo admin raíz) ----------
export interface AdminUser { id: string; name: string; email: string; is_root: boolean; since: string }
export async function listAdmins(): Promise<AdminUser[]> {
  const { data } = await rpcSafe("admin_list_admins");
  return (data as AdminUser[]) ?? [];
}
export async function setAdminByEmail(email: string, grant: boolean): Promise<boolean> {
  const { data, error } = await rpcSafe("admin_set_admin", { p_email: email, p_grant: grant });
  if (error) throw error;
  return Boolean(data);
}

export interface PendingId { id: string; name: string; doc: string }
export async function getPendingIds(): Promise<PendingId[]> {
  const { data } = await rpcSafe("admin_pending_ids");
  return (data as PendingId[]) ?? [];
}
export async function reviewId(target: string, approve: boolean) {
  const { error } = await rpcSafe("admin_review_id", { p_user: target, p_approve: approve });
  if (error) throw error;
}

// ---------- Gestión de usuarios (buscar, cambiar plan, stats) ----------
export interface AdminUserRow {
  id: string; name: string; last_name: string | null; email: string; phone: string | null;
  plan: string; role: string | null; location: string; created_at: string;
  last_active_at: string | null; is_banned: boolean; is_admin: boolean;
  rating_avg: number | null; rating_count: number | null; likes_received: number | null;
}
export async function searchUsers(q: string): Promise<AdminUserRow[]> {
  const { data, error } = await rpcSafe("admin_search_users", { q: q || null });
  if (error) throw error;
  return (data as AdminUserRow[]) ?? [];
}
export async function setUserPlan(userId: string, plan: string): Promise<void> {
  const { error } = await rpcSafe("admin_set_plan", { p_user: userId, p_plan: plan });
  if (error) throw error;
}
export interface AdminUserStats {
  likes_given: number; super_likes: number; matches: number; messages: number;
  profile_visits: number; photos: number; reviews: number;
}
export async function getUserStats(userId: string): Promise<AdminUserStats | null> {
  const { data } = await rpcSafe("admin_user_stats", { p_user: userId });
  return (data as AdminUserStats) ?? null;
}

// ---------- Errores de la app (monitorización propia) ----------
export interface ErrorEvent {
  id: number; source: "client" | "server" | "csp"; message: string; stack: string | null; url: string | null;
  user_agent: string | null; occurrences: number; first_seen: string; last_seen: string; resolved_at: string | null;
}
export async function getErrors(status: "open" | "resolved" | "all" = "open"): Promise<ErrorEvent[]> {
  const { errors } = await api.get<{ errors: ErrorEvent[] }>(`/admin/errors?status=${status}`);
  return errors;
}
export async function resolveError(id: number) {
  await api.post(`/admin/errors/${id}/resolve`);
}

// ---------- Cuentas que comparten dispositivo ----------
export interface DuplicateDevice {
  label: string | null;
  accounts: { id: string; email: string; name: string | null; banned: boolean; last_seen: string }[];
}
export async function getDuplicates(): Promise<DuplicateDevice[]> {
  const { devices } = await api.get<{ devices: DuplicateDevice[] }>("/admin/duplicates");
  return devices;
}

// ---------- Verificación de pisos ----------
export interface ListingVerificationRequest {
  id: string; provider_id: string; method: "photos" | "video"; status: string; distance_m: number | null;
  note: string | null; created_at: string; name: string; flat_location: string | null; email: string | null; photo_url: string | null;
}
export async function getListingVerifications(): Promise<ListingVerificationRequest[]> {
  const { requests } = await api.get<{ requests: ListingVerificationRequest[] }>("/admin/verifications");
  return requests;
}
export async function reviewListingVerification(id: string, approve: boolean, note = "") {
  await api.post(`/admin/verifications/${id}`, { approve, note });
}

// ---------- Antifraude ----------
export interface PhotoFlag {
  photo_id: string; match_id: string; distance: number; created_at: string;
  photo_path: string; photo_owner: string; photo_owner_name: string; photo_owner_since: string;
  match_path: string; match_owner: string; match_owner_name: string; match_owner_since: string;
}
export async function getPhotoFlags(): Promise<{ base: string; flags: PhotoFlag[] }> {
  return api.get<{ base: string; flags: PhotoFlag[] }>("/admin/photo-flags");
}
export async function reviewPhotoFlag(photo_id: string, match_id: string) {
  await api.post("/admin/photo-flags/review", { photo_id, match_id });
}
export interface PriceAnomaly { profile_id: string; name: string; flat_location: string; price: number; avg_price: number; samples: number; created_at: string }
export async function getPriceAnomalies(): Promise<PriceAnomaly[]> {
  return (await api.get<{ listings: PriceAnomaly[] }>("/admin/price-anomalies")).listings;
}

// ---------- Lista de espera ----------
export interface WaitlistCity { city_key: string; city: string; waiting: number; notified: number; last_signup: string }
export async function getWaitlist(): Promise<WaitlistCity[]> {
  return (await api.get<{ cities: WaitlistCity[] }>("/admin/waitlist")).cities;
}
export async function notifyWaitlist(city_key: string): Promise<number> {
  return (await api.post<{ sent: number }>("/admin/waitlist/notify", { city_key })).sent;
}

// ---------- Embajadores ----------
export interface AmbassadorRow {
  user_id: string; university: string; motivation: string; instagram: string | null; status: "pending" | "approved" | "rejected";
  created_at: string; reviewed_at: string | null; name: string; referrals_count: number; email: string;
}
export async function getAmbassadors(): Promise<AmbassadorRow[]> {
  return (await api.get<{ ambassadors: AmbassadorRow[] }>("/admin/ambassadors")).ambassadors;
}
export async function reviewAmbassador(id: string, approve: boolean) {
  await api.post(`/admin/ambassadors/${id}`, { approve });
}

// ---------- Rendimiento ----------
export interface RouteLatency { route: string; count: number; errors: number; avg_ms: number; p50_lt_ms: number | null; p95_lt_ms: number | null; max_ms: number }
export async function getLatency(hours = 24): Promise<RouteLatency[]> {
  return (await api.get<{ routes: RouteLatency[] }>(`/admin/latency?hours=${hours}`)).routes;
}
