import { useEffect } from "react";
import { Navigate, Outlet, useLocation } from "react-router-dom";
import { LogoMark } from "../ui/Logo";
import { useAuthStore } from "../../stores/authStore";
import { useProfileStore } from "../../stores/profileStore";

export function Splash() {
  return (
    <div className="grid min-h-dvh place-items-center bg-canvas">
      <LogoMark className="h-12 w-12 animate-pulse" />
    </div>
  );
}

/** Exige sesión iniciada (y contraseña definitiva). */
export function RequireAuth() {
  const { user, loading, init } = useAuthStore();
  const location = useLocation();
  useEffect(() => {
    void init();
  }, [init]);

  if (loading) return <Splash />;
  if (!user) return <Navigate to="/auth/login" replace state={{ from: location.pathname }} />;
  if (user.mustChangePassword) return <Navigate to="/auth/change-password" replace />;
  return <Outlet />;
}

/** Solo administradores. */
export function RequireAdmin() {
  const { profile, loaded, load } = useProfileStore();
  useEffect(() => {
    void load();
  }, [load]);

  if (!loaded) return <Splash />;
  if (!profile?.is_admin) return <Navigate to="/app" replace />;
  return <Outlet />;
}

/** Exige perfil completo (con rol); si no, envía al onboarding. */
export function RequireProfile() {
  const { profile, loaded, load } = useProfileStore();
  useEffect(() => {
    void load();
  }, [load]);

  if (!loaded) return <Splash />;
  // Los admins no tienen perfil de roomie: su sitio es el panel.
  if (profile?.is_admin) return <Navigate to="/admin" replace />;
  if (!profile?.role) return <Navigate to="/onboarding" replace />;
  return <Outlet />;
}

/** Pantallas de acceso: si ya hay sesión, a la app. */
export function GuestOnly() {
  const { user, loading, init } = useAuthStore();
  useEffect(() => {
    void init();
  }, [init]);
  if (loading) return <Splash />;
  if (user) return <Navigate to={user.mustChangePassword ? "/auth/change-password" : "/app"} replace />;
  return <Outlet />;
}
