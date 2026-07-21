import { supabase } from "../lib/supabase";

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
  const { data, error } = await supabase.rpc("admin_overview");
  if (error) throw error;
  return data as AdminOverview;
}

export async function getBlockStats(): Promise<BlockStat[]> {
  const { data, error } = await supabase.rpc("admin_block_stats");
  if (error) throw error;
  return (data as BlockStat[]) ?? [];
}

export async function getBlockDetails(target: string): Promise<BlockDetail[]> {
  const { data, error } = await supabase.rpc("admin_block_details", { target });
  if (error) throw error;
  return (data as BlockDetail[]) ?? [];
}

export async function setBan(target: string, banned: boolean) {
  const { error } = await supabase.rpc("admin_set_ban", { target, banned });
  if (error) throw error;
}

export interface TimePoint { day: string; signups: number; matches: number; messages: number; likes: number }
export interface Distribution {
  plans: { key: string; value: number }[];
  roles: { key: string; value: number }[];
  verification: { key: string; value: number }[];
}

export async function getTimeseries(days = 30): Promise<TimePoint[]> {
  const { data } = await supabase.rpc("admin_timeseries", { p_days: days });
  return (data as TimePoint[]) ?? [];
}

export async function getDistribution(): Promise<Distribution> {
  const { data } = await supabase.rpc("admin_distribution");
  return (data as Distribution) ?? { plans: [], roles: [], verification: [] };
}

/** URL firmada para ver el documento de identidad desde el panel. */
export async function getIdDocUrl(userId: string): Promise<string | null> {
  const { data: path } = await supabase.rpc("admin_id_doc_path", { p_user: userId });
  if (!path) return null;
  const { data } = await supabase.storage.from("documents").createSignedUrl(path as string, 300);
  return data?.signedUrl ?? null;
}

// ---------- Ticketing de denuncias ----------
export interface Ticket {
  id: string; reason: string; details: string | null; status: string; admin_notes: string | null;
  created_at: string; reported_id: string; reported_name: string; reported_last_name: string | null;
  reported_phone: string | null; reported_email: string | null; is_banned: boolean;
  id_doc_path: string | null; total_reports: number; reporter_name: string | null;
}

export async function getTickets(status?: string): Promise<Ticket[]> {
  const { data } = await supabase.rpc("admin_tickets", { p_status: status ?? null });
  return (data as Ticket[]) ?? [];
}

export async function setTicket(id: string, status: string, notes: string) {
  const { error } = await supabase.rpc("admin_set_ticket", { p_report: id, p_status: status, p_notes: notes || null });
  if (error) throw error;
}

// ---------- Baneos permanentes por identidad ----------
export async function banIdentity(userId: string, reason: string) {
  const { error } = await supabase.rpc("admin_ban_identity", { p_user: userId, p_reason: reason });
  if (error) throw error;
}

export interface BannedIdentity {
  id: string; user_id: string | null; email: string | null; phone: string | null;
  full_name: string | null; reason: string | null; active: boolean; banned_at: string;
}

export async function getBannedIdentities(): Promise<BannedIdentity[]> {
  const { data } = await supabase.from("banned_identities").select("*").order("banned_at", { ascending: false });
  return (data as BannedIdentity[]) ?? [];
}

export async function unbanIdentity(banId: string) {
  const { error } = await supabase.rpc("admin_unban_identity", { p_ban: banId });
  if (error) throw error;
}

// ---------- Ingresos, geo y eventos ----------
export interface Revenue {
  plus_monthly: number; plus_annual: number; pro_monthly: number; pro_annual: number;
  mrr: number; arr: number; paying_users: number;
}
export async function getRevenue(): Promise<Revenue | null> {
  const { data } = await supabase.rpc("admin_revenue");
  return (data as Revenue) ?? null;
}

export interface GeoPoint { city: string; country: string; lat: number | null; lng: number | null; sessions: number; users: number }
export async function getGeo(days = 30): Promise<GeoPoint[]> {
  const { data } = await supabase.rpc("admin_geo", { p_days: days });
  return (data as GeoPoint[]) ?? [];
}

export interface EventStat { type: string; target: string; total: number }
export async function getEvents(days = 30): Promise<EventStat[]> {
  const { data } = await supabase.rpc("admin_events", { p_days: days });
  return (data as EventStat[]) ?? [];
}

// ---------- Gestión de administradores (solo admin raíz) ----------
export interface AdminUser { id: string; name: string; email: string; is_root: boolean; since: string }
export async function listAdmins(): Promise<AdminUser[]> {
  const { data } = await supabase.rpc("admin_list_admins");
  return (data as AdminUser[]) ?? [];
}
export async function setAdminByEmail(email: string, grant: boolean): Promise<boolean> {
  const { data, error } = await supabase.rpc("admin_set_admin", { p_email: email, p_grant: grant });
  if (error) throw error;
  return Boolean(data);
}

export interface PendingId { id: string; name: string; doc: string }
export async function getPendingIds(): Promise<PendingId[]> {
  const { data } = await supabase.rpc("admin_pending_ids");
  return (data as PendingId[]) ?? [];
}
export async function reviewId(target: string, approve: boolean) {
  const { error } = await supabase.rpc("admin_review_id", { p_user: target, p_approve: approve });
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
  const { data, error } = await supabase.rpc("admin_search_users", { q: q || null });
  if (error) throw error;
  return (data as AdminUserRow[]) ?? [];
}
export async function setUserPlan(userId: string, plan: string): Promise<void> {
  const { error } = await supabase.rpc("admin_set_plan", { p_user: userId, p_plan: plan });
  if (error) throw error;
}
export interface AdminUserStats {
  likes_given: number; super_likes: number; matches: number; messages: number;
  profile_visits: number; photos: number; reviews: number;
}
export async function getUserStats(userId: string): Promise<AdminUserStats | null> {
  const { data } = await supabase.rpc("admin_user_stats", { p_user: userId });
  return (data as AdminUserStats) ?? null;
}
