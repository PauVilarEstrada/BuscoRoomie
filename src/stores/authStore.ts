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
    if (user && !user.mustChangePassword) void startRealtime(user.signalKey);
    return user;
  },

  signOut: async () => {
    await api.post("/auth/logout").catch(() => undefined);
    stopRealtime();
    set({ user: null });
  },
}));

/** Id del usuario con sesión (para servicios). Lanza si no hay sesión. */
export function currentUserId(): string {
  const id = useAuthStore.getState().user?.id;
  if (!id) throw new Error("No hay sesión");
  return id;
}
