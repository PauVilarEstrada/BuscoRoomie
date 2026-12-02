import { tx } from "./tx";
/**
 * Cliente HTTP de la API propia (/api). La sesión viaja en una cookie
 * httpOnly que el JavaScript no puede leer: no hay tokens en localStorage.
 */

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

const NETWORK_ERROR = "network";
const UNAUTHENTICATED = 401;

type Listener = () => void;
const unauthenticatedListeners = new Set<Listener>();

/** Se llama cuando la API responde 401 (sesión caducada o cerrada en otro dispositivo). */
export function onUnauthenticated(fn: Listener): () => void {
  unauthenticatedListeners.add(fn);
  return () => unauthenticatedListeners.delete(fn);
}

const DEVICE_KEY = "cv-device";

/** Identificador aleatorio de este navegador (para avisar de inicios de sesión desde dispositivos nuevos). */
function deviceId(): string {
  try {
    const existing = localStorage.getItem(DEVICE_KEY);
    if (existing) return existing;
    const id = crypto.randomUUID();
    localStorage.setItem(DEVICE_KEY, id);
    return id;
  } catch {
    return "";
  }
}

async function request<T>(method: string, path: string, payload?: unknown): Promise<T> {
  const isForm = payload instanceof FormData;
  const headers: Record<string, string> = { "X-Device-Id": deviceId() };
  if (payload !== undefined && !isForm) headers["Content-Type"] = "application/json";
  const init: RequestInit = {
    method,
    credentials: "same-origin",
    headers,
    body: encode(payload),
  };
  const res = await fetch(`/api${path}`, init).catch(() => {
    throw new ApiError(0, NETWORK_ERROR, tx("No hay conexión. Revisa tu red e inténtalo de nuevo."));
  });
  const text = await res.text();
  const data = text ? (JSON.parse(text) as Record<string, unknown>) : {};
  if (!res.ok) {
    if (res.status === UNAUTHENTICATED) unauthenticatedListeners.forEach((fn) => fn());
    throw new ApiError(res.status, String(data.error ?? "error"), String(data.message ?? tx("Algo ha fallado.")));
  }
  return data as T;
}

function encode(payload: unknown): BodyInit | undefined {
  if (payload === undefined) return undefined;
  return payload instanceof FormData ? payload : JSON.stringify(payload);
}

export const api = {
  get: <T>(path: string) => request<T>("GET", path),
  post: <T>(path: string, payload: unknown = {}) => request<T>("POST", path, payload),
  put: <T>(path: string, payload: unknown = {}) => request<T>("PUT", path, payload),
  patch: <T>(path: string, payload: unknown = {}) => request<T>("PATCH", path, payload),
  del: <T>(path: string, payload?: unknown) => request<T>("DELETE", path, payload),
};

/** Llama a una función de negocio de la base de datos (ver server/routes/rpc.ts). */
export async function rpc<T = unknown>(fn: string, args: Record<string, unknown> = {}): Promise<T> {
  const { data } = await api.post<{ data: T }>(`/rpc/${fn}`, { args });
  return data;
}

/** Variante que no lanza: devuelve { data, error } para código que prefiere comprobarlo. */
export async function rpcSafe<T = unknown>(
  fn: string,
  args: Record<string, unknown> = {},
): Promise<{ data: T | null; error: ApiError | null }> {
  try {
    return { data: await rpc<T>(fn, args), error: null };
  } catch (err) {
    return { data: null, error: err instanceof ApiError ? err : new ApiError(0, "error", String(err)) };
  }
}

/** Sube un archivo junto a otros campos de formulario. */
export function upload<T>(path: string, file: Blob, fields: Record<string, string | number | null | undefined> = {}, filename = "file") {
  const form = new FormData();
  form.set("file", file, filename);
  Object.entries(fields)
    .filter(([, v]) => v !== undefined && v !== null)
    .forEach(([k, v]) => form.set(k, String(v)));
  return api.post<T>(path, form);
}

// ---------------------------------------------------------------------------
// URLs de ficheros
// ---------------------------------------------------------------------------
let photosBase = "/api/files/photos/";

export function setPhotosBase(base: string) {
  photosBase = base;
}

/** URL pública de una foto de perfil o de piso a partir de su ruta. */
export function photoUrl(storagePath: string): string {
  return `${photosBase}${storagePath}`;
}
