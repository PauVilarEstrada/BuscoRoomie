/**
 * /api/rpc/:fn — llama a funciones SQL de negocio, con lista blanca.
 *
 * Solo se pueden invocar las funciones listadas aquí, con los nombres de
 * argumento reales leídos del catálogo de Postgres; los valores van siempre
 * parametrizados. Se ejecutan como app_user con el id del usuario de la
 * sesión, así que la lógica y los permisos SQL (assert_admin, RLS…) se aplican.
 * La forma de la respuesta imita a PostgREST: filas, objeto o valor escalar.
 */
import { Hono } from "hono";
import { z } from "zod";
import { asUser, sql, type Tx } from "../db.js";
import { body, fail, HTTP, type AppEnv } from "../http.js";

export const USER_RPCS = [
  "zone_avg_price", "who_liked_me", "verify_code", "use_passport", "touch_active",
  "start_direct_conversation", "set_room_status", "set_listing_available", "set_group_looking",
  "set_application_status", "response_time_hours", "respond_visit", "request_verification_code",
  "rename_group", "remove_group_member", "register_view", "record_profile_view", "provider_stats",
  "propose_visit", "profile_badges", "photo_is_duplicate", "my_visitors", "my_visitor_count",
  "my_referral_code", "my_partner", "my_groups", "mark_group_read", "mark_conversation_read",
  "leave_group", "join_open_group", "join_group", "group_unread_counts", "group_members_list",
  "get_usage", "get_unread_counts", "get_swipes_remaining", "get_superlikes_remaining", "get_reviews",
  "get_passport", "get_boost_state", "found_roomie", "discover_groups", "create_group_invite",
  "create_group", "create_couple_invite", "clear_passport", "can_review", "break_couple",
  "apply_referral", "accept_couple", "activate_boost", "get_hidden_profile_ids", "update_group_meta",
  "public_profile", "get_invite", "respond_application", "provider_insights",
  "my_squad", "create_squad_invite", "squad_invite_info", "accept_squad", "leave_squad",
  "confirm_listing", "listing_status", "zone_price_stats",
] as const;

export const ADMIN_RPCS = [
  "admin_user_stats", "admin_unban_identity", "admin_timeseries", "admin_tickets", "admin_support_tickets", "admin_web_stats",
  "admin_set_ticket", "admin_set_plan", "admin_set_ban", "admin_set_admin", "admin_search_users",
  "admin_review_id", "admin_revenue", "admin_pending_ids", "admin_overview", "admin_list_admins",
  "admin_geo", "admin_faq_gaps", "admin_events", "admin_distribution", "admin_block_stats",
  "admin_block_details", "admin_ban_identity", "admin_set_support_ticket", "admin_duplicate_photos",
  "admin_strip_roomie_profile", "admin_set_premium",
] as const;

/** Funciones que también puede llamar un visitante sin sesión (páginas públicas). */
const ANONYMOUS = new Set<string>(["public_profile", "get_invite", "squad_invite_info"]);
const ALLOWED = new Set<string>([...USER_RPCS, ...ADMIN_RPCS]);
const ADMIN = new Set<string>(ADMIN_RPCS);
const NO_USER = "00000000-0000-0000-0000-000000000000";

interface FnMeta {
  args: string[];
  /** Argumentos sin valor por defecto (obligatorios). */
  required: string[];
  returnsSet: boolean;
  composite: boolean;
  isVoid: boolean;
}

let catalog: Promise<Map<string, FnMeta>> | null = null;

interface CatalogRow {
  proname: string;
  proargnames: string[] | null;
  proargmodes: string[] | null;
  proretset: boolean;
  pronargdefaults: number;
  typtype: string;
  typname: string;
}

const INPUT_MODES = ["i", "b", "v"];

function toMeta(r: CatalogRow): [string, FnMeta] {
  // Solo argumentos de entrada (los OUT de RETURNS TABLE no se pasan).
  const names = r.proargnames ?? [];
  const modes = r.proargmodes ?? names.map(() => "i");
  const args = names.filter((_, i) => INPUT_MODES.includes(modes[i] ?? "i"));
  const required = args.slice(0, Math.max(0, args.length - r.pronargdefaults));
  return [r.proname, { args, required, returnsSet: r.proretset, composite: r.typtype === "c" || r.typname === "record", isVoid: r.typname === "void" }];
}

async function readCatalog(): Promise<Map<string, FnMeta>> {
  const rows = await sql()<CatalogRow[]>`
    select p.proname, p.proargnames, p.proargmodes::text[] as proargmodes, p.proretset, p.pronargdefaults, t.typtype, t.typname
      from pg_proc p join pg_type t on t.oid = p.prorettype
     where p.pronamespace = 'public'::regnamespace and p.proname = any(${[...ALLOWED]})
  `;
  return new Map(rows.map(toMeta));
}

function loadCatalog(): Promise<Map<string, FnMeta>> {
  catalog ??= readCatalog();
  return catalog;
}

const argValue = (v: unknown) => (v !== null && typeof v === "object" && !Array.isArray(v) ? JSON.stringify(v) : v);

async function call(tx: Tx, fn: string, meta: FnMeta, args: Record<string, unknown>) {
  const unknown = Object.keys(args).filter((k) => !meta.args.includes(k));
  if (unknown.length) fail(HTTP.badRequest, "bad_args", `Argumentos no válidos: ${unknown.join(", ")}`);
  const missing = meta.required.filter((k) => !(k in args));
  if (missing.length) fail(HTTP.badRequest, "missing_args", `Faltan argumentos: ${missing.join(", ")}`);
  const names = Object.keys(args);
  const placeholders = names.map((n, i) => `"${n}" => $${i + 1}`).join(", ");
  const rows = await tx.unsafe(`select * from public."${fn}"(${placeholders})`, names.map((n) => argValue(args[n])) as never[]);
  if (meta.isVoid) return null;
  if (meta.returnsSet) return meta.composite ? rows : rows.map((r) => r[fn]);
  if (meta.composite) return rows[0] ?? null;
  return rows[0]?.[fn] ?? null;
}

export const rpcRoutes = new Hono<AppEnv>().post("/:fn", async (c) => {
  const fn = c.req.param("fn");
  if (!ALLOWED.has(fn)) return fail(HTTP.notFound, "unknown_rpc", "Operación no disponible.");
  const user = c.get("user");
  if (!user && !ANONYMOUS.has(fn)) return fail(HTTP.unauthorized, "unauthenticated", "Inicia sesión para continuar.");
  if (ADMIN.has(fn)) {
    const [row] = await sql()<{ ok: boolean }[]>`select app.is_admin(${user?.id ?? NO_USER}) as ok`;
    if (!row?.ok) return fail(HTTP.forbidden, "forbidden", "Solo administradores.");
  }
  const input = await body(c, z.object({ args: z.record(z.string(), z.unknown()).default({}) }).default({ args: {} }));
  const meta = (await loadCatalog()).get(fn);
  if (!meta) return fail(HTTP.notFound, "unknown_rpc", "Operación no disponible.");
  const data = await asUser(user?.id ?? NO_USER, (tx) => call(tx, fn, meta, input.args));
  return c.json({ data });
});
