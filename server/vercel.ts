/**
 * Vercel, fuera de Next.js, no admite rutas catch-all de varios segmentos en /api.
 * vercel.json envía todo a la función /api con la ruta en `__path`; aquí se restaura.
 */
const PATH_PARAM = "__path";

export function restorePath(request: Request): Request {
  const url = new URL(request.url);
  const path = url.searchParams.get(PATH_PARAM);
  if (path === null) return request;
  url.searchParams.delete(PATH_PARAM);
  url.pathname = `/api/${path}`;
  return new Request(url, request);
}
