/**
 * Servidor de desarrollo: misma app que en Vercel, en http://localhost:8787.
 * Vite (puerto 5173) redirige /api a este servidor.
 */
import { serve } from "@hono/node-server";
import { createApp } from "./app.js";

const PORT = Number(process.env.API_PORT ?? "8787");

serve({ fetch: createApp().fetch, port: PORT }, (info) => {
  console.info(`API lista en http://localhost:${info.port}/api`);
});
