import { tx } from "../lib/tx";
import { create } from "zustand";
import { api, onUnauthenticated, setPhotosBase } from "../lib/api";
import { startRealtime, stopRealtime } from "../lib/realtime";

export interface AuthUser {
  id: string;
  email: string;
  emailConfirmed: boolean;
  mfaEnabled: boolean;
  mustChangePassword: boolean;
  signalKey: string;
  isAdmin: boolean;
  mfaSetupRequired: boolean;
}

interface AuthState {
  user: AuthUser | null;
  loading: boolean;
  mailEnabled: boolean;
  /** Carga la sesión actual (una vez al arrancar; idempotente). */
  init: () => Promise<void>;
  /** Vuelve a leer la sesión (tras login, cambio de contraseña…). */
  refresh: () => Promise<AuthUser | null>;
  signOut: () => Promise<void>;
}

let initialized: Promise<void> | null = null;

/**
 * Marca local de "aquí había sesión" (la cookie es HttpOnly y no se puede leer).
 * Solo decide si las pantallas de acceso esperan a la API antes de pintar.
 */
const SESSION_HINT = "br-session";

export function hadSession(): boolean {
  try {
    return localStorage.getItem(SESSION_HINT) === "1";
  } catch {
    return false;
  }
}

function rememberSession(active: boolean): void {
  try {
    if (active) localStorage.setItem(SESSION_HINT, "1");
    else localStorage.removeItem(SESSION_HINT);
  } catch {
    /* almacenamiento bloqueado: las pantallas de acceso se pintan sin esperar */
  }
}

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  loading: true,
  mailEnabled: false,

  init: () => {
    initialized ??= (async () => {
      onUnauthenticated(() => {
        if (get().user) {
          stopRealtime();
          set({ user: null });
        }
      });
      const cfg = await api.get<{ photosBase: string }>("/config").catch(() => null);
      if (cfg) setPhotosBase(cfg.photosBase);
      await get().refresh();
    })();
    return initialized;
  },

  refresh: async () => {
    const res = await api.get<{ user: AuthUser | null; mailEnabled: boolean }>("/auth/me").catch(() => null);
    const user = res?.user ?? null;
    set({ user, loading: false, mailEnabled: res?.mailEnabled ?? false });
    // Sin respuesta (res null) no se sabe nada: se conserva la marca.
    if (res) rememberSession(Boolean(user));
    if (user && !user.mustChangePassword && !user.mfaSetupRequired) void startRealtime(user.signalKey);
    return user;
  },

  signOut: async () => {
    await api.post("/auth/logout").catch(() => undefined);
    stopRealtime();
    rememberSession(false);
    set({ user: null });
  },
}));

/** Siguiente pantalla obligatoria antes de usar la app, si la hay. */
export function pendingAuthStep(user: AuthUser | null): string | null {
  if (!user) return null;
  if (user.mustChangePassword) return "/auth/change-password";
  if (user.mfaSetupRequired) return "/auth/setup-mfa";
  return null;
}

/** Id del usuario con sesión (para servicios). Lanza si no hay sesión. */
export function currentUserId(): string {
  const id = useAuthStore.getState().user?.id;
  if (!id) throw new Error(tx("No hay sesión"));
  return id;
}
