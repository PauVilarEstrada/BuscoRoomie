/**
 * Latencia por endpoint sin servicios externos: cada instancia agrega en
 * memoria (ruta × hora) y vuelca a Postgres por lotes. Si una instancia
 * serverless se recicla se pierden como mucho unos segundos de métricas.
 */
import type { MiddlewareHandler } from "hono";
import { sql } from "./db.js";
import type { AppEnv } from "./http.js";

/** Límites superiores (ms) del histograma; el último cubo es «≥ 2000». */
export const BUCKETS_MS = [50, 100, 200, 500, 1000, 2000] as const;
const FLUSH_EVERY_MS = 30_000;
const FLUSH_AT = 200;
const HOUR_MS = 3_600_000;
const HTTP_SERVER_ERROR = 500;

interface Agg { route: string; hour: string; count: number; errors: number; total_ms: number; max_ms: number; buckets: number[] }

const pending = new Map<string, Agg>();
let observed = 0;
let lastFlush = Date.now();

function bucketOf(ms: number): number {
  const i = BUCKETS_MS.findIndex((limit) => ms < limit);
  return i === -1 ? BUCKETS_MS.length : i;
}

export function record(route: string, ms: number, error: boolean, now = Date.now()): void {
  const hour = new Date(Math.floor(now / HOUR_MS) * HOUR_MS).toISOString();
  const key = `${route}|${hour}`;
  const agg = pending.get(key) ?? { route, hour, count: 0, errors: 0, total_ms: 0, max_ms: 0, buckets: Array<number>(BUCKETS_MS.length + 1).fill(0) };
  agg.count += 1;
  agg.errors += error ? 1 : 0;
  agg.total_ms += Math.round(ms);
  agg.max_ms = Math.max(agg.max_ms, Math.round(ms));
  agg.buckets[bucketOf(ms)] = (agg.buckets[bucketOf(ms)] ?? 0) + 1;
  pending.set(key, agg);
  observed += 1;
}

export async function flushMetrics(force = false): Promise<void> {
  if (pending.size === 0) return;
  if (!force && observed < FLUSH_AT && Date.now() - lastFlush < FLUSH_EVERY_MS) return;
  const batch = [...pending.values()];
  pending.clear();
  observed = 0;
  lastFlush = Date.now();
  await sql()`select app.add_request_metrics(${sql().json(batch as never)})`.catch(() => undefined);
}

/** Mide cada petición por patrón de ruta (p. ej. "POST /api/conversations/:id/messages"). */
export const metricsMiddleware: MiddlewareHandler<AppEnv> = async (c, next) => {
  const start = performance.now();
  await next();
  const route = `${c.req.method} ${c.req.routePath}`;
  record(route, performance.now() - start, c.res.status >= HTTP_SERVER_ERROR);
  await flushMetrics();
};
