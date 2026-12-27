/**
 * Punto de entrada en Vercel Functions (Node.js). Todas las rutas /api/* (y las
 * de SEO) las atiende la app Hono de /server; ver los rewrites de vercel.json.
 */
import { createApp } from "../server/app.js";
import { restorePath } from "../server/vercel.js";

const app = createApp();
const handler = (request: Request) => app.fetch(restorePath(request));

export const GET = handler;
export const POST = handler;
export const PUT = handler;
export const PATCH = handler;
export const DELETE = handler;
export const OPTIONS = handler;
