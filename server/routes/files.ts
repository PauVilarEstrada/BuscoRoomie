/**
 * /api/files/:bucket/* — solo en modo de almacenamiento local (desarrollo).
 * En producción los ficheros los sirve Supabase Storage directamente.
 */
import { Hono } from "hono";
import { z } from "zod";
import { fail, HTTP, type AppEnv } from "../http.js";
import { readLocal, sniff } from "../storage.js";

const CACHE_PUBLIC = "public, max-age=31536000, immutable";

export const fileRoutes = new Hono<AppEnv>().get("/:bucket/*", async (c) => {
  const bucket = z.enum(["photos", "chat", "documents"]).parse(c.req.param("bucket"));
  const path = decodeURIComponent(c.req.path.split(`/api/files/${bucket}/`)[1] ?? "");
  if (!path) return fail(HTTP.notFound, "not_found", "No encontrado.");
  const data = await readLocal(bucket, path, c.req.query("exp"), c.req.query("sig")).catch(() =>
    fail(HTTP.notFound, "not_found", "No encontrado."),
  );
  c.header("Content-Type", sniff(data)?.mime ?? "application/octet-stream");
  c.header("Cache-Control", bucket === "photos" ? CACHE_PUBLIC : "private, max-age=300");
  return c.body(data as Uint8Array<ArrayBuffer>);
});
