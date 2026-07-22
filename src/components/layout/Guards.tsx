import { useEffect } from "react";
import { Navigate, Outlet } from "react-router-dom";
import { useAuthStore } from "../../stores/authStore";
import { useProfileStore } from "../../stores/profileStore";
import { isSupabaseConfigured } from "../../lib/supabase";

function Spinner() {
  return (
    <div className="grid min-h-dvh place-items-center">
      <div className="h-8 w-8 animate-spin rounded-full border-2 border-brand-500 border-t-transparent" />
    </div>
  );
}

/** Exige sesión iniciada. */
export function RequireAuth() {
  const { session, loading, init } = useAuthStore();
  useEffect(() => init(), [init]);

  if (!isSupabaseConfigured) return <Outlet />; // modo demo sin backend
  if (loading) return <Spinner />;
  if (!session) return <Navigate to="/auth/login" replace />;
  return <Outlet />;
}

/** Solo administradores (profiles.is_admin). */
export function RequireAdmin() {
  const { profile, loaded, load } = useProfileStore();
  useEffect(() => { void load(); }, [load]);

  if (!isSupabaseConfigured) return <Outlet />;
  if (!loaded) return <Spinner />;
  if (!profile?.is_admin) return <Navigate to="/app" replace />;
  return <Outlet />;
}

/** Exige perfil completo (con rol); si no, envía al onboarding. */
export function RequireProfile() {
  const { profile, loaded, load } = useProfileStore();
  useEffect(() => { void load(); }, [load]);

  if (!isSupabaseConfigured) return <Outlet />;
  if (!loaded) return <Spinner />;
  // Los admins son solo admins: no tienen perfil de roomie, así que su sitio
  // es el panel, no la app ni el onboarding.
  if (profile?.is_admin) return <Navigate to="/admin" replace />;
  if (!profile || !profile.role) return <Navigate to="/onboarding" replace />;
  return <Outlet />;
}
