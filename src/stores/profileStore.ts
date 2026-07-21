import { create } from "zustand";
import type { Profile } from "../types/db";
import { fetchMyProfile } from "../services/profileService";

interface ProfileState {
  profile: Profile | null;
  loaded: boolean;
  loading: boolean;
  load: () => Promise<Profile | null>;
  refresh: () => Promise<void>;
  clear: () => void;
}

export const useProfileStore = create<ProfileState>((set, get) => ({
  profile: null,
  loaded: false,
  loading: false,

  load: async () => {
    if (get().loaded || get().loading) return get().profile;
    set({ loading: true });
    const profile = await fetchMyProfile().catch(() => null);
    set({ profile, loaded: true, loading: false });
    return profile;
  },

  refresh: async () => {
    const profile = await fetchMyProfile().catch(() => null);
    set({ profile, loaded: true });
  },

  clear: () => set({ profile: null, loaded: false }),
}));
