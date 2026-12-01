/**
 * Punto de entrada en Vercel Functions (Node.js). Todas las rutas /api/* las
 * atiende la app Hono de /server.
 */
import { handle } from "hono/vercel";
import { createApp } from "../server/app.js";

const app = createApp();
const handler = handle(app);

export const GET = handler;
export const POST = handler;
export const PUT = handler;
export const PATCH = handler;
export const DELETE = handler;
export const OPTIONS = handler;
