import type { ComponentType } from "react";
import { createBrowserRouter, Navigate, Outlet } from "react-router";
import Landing from "./pages/Landing";
import CookieBanner from "./components/legal/CookieBanner";
import PageViews from "./components/legal/PageViews";
import ErrorPage from "./components/layout/ErrorPage";

/**
 * Code-splitting: cada vista se carga en su propio chunk bajo demanda.
 * Solo la landing (y las librerías base) entran en el bundle inicial.
 * Todo lo que necesita sesión (guards, app) se difiere hasta que se navega,
 * para que la portada cargue lo más ligera posible.
 * `page` adapta un `export default`; `named` un export con nombre.
 */
const page = (loader: () => Promise<{ default: ComponentType }>) => async () => {
  const m = await loader();
  return { Component: m.default };
};
const named = (loader: () => Promise<Record<string, ComponentType>>, key: string) => async () => {
  const m = await loader();
  return { Component: m[key] };
};
const guards = () => import("./components/layout/Guards");

export const router = createBrowserRouter([
  {
    errorElement: <ErrorPage />,
    element: (
      <>
        <Outlet />
        <CookieBanner />
        <PageViews />
      </>
    ),
    children: [
      { path: "/", element: <Landing /> },
      {
        lazy: named(guards, "GuestOnly"),
        children: [
          { path: "/auth/login", lazy: page(() => import("./pages/auth/Login")) },
          { path: "/auth/register", lazy: page(() => import("./pages/auth/Register")) },
          { path: "/auth/forgot", lazy: page(() => import("./pages/auth/ForgotPassword")) },
        ],
      },
      { path: "/auth/reset", lazy: page(() => import("./pages/auth/ResetPassword")) },
      { path: "/auth/verify", lazy: page(() => import("./pages/auth/VerifyEmail")) },
      { path: "/auth/change-password", lazy: page(() => import("./pages/auth/ChangePassword")) },
      { path: "/auth/setup-mfa", lazy: page(() => import("./pages/auth/SetupMfa")) },
      { path: "/contacto", lazy: page(() => import("./pages/Contact")) },
      { path: "/contact", element: <Navigate to="/contacto" replace /> },
      { path: "/legal/:doc", lazy: page(() => import("./pages/legal/LegalPage")) },
      // Convivo es gratis: la antigua página de precios lleva a la portada.
      { path: "/pricing", element: <Navigate to="/#gratis" replace /> },
      { path: "/join/:token", lazy: page(() => import("./pages/JoinGroup")) },
      { path: "/u/:id", lazy: page(() => import("./pages/PublicProfile")) },
      { path: "/pair/:token", lazy: page(() => import("./pages/PairAccept")) },
      { path: "/embajadores", lazy: page(() => import("./pages/Ambassadors")) },
      {
        lazy: named(guards, "RequireAuth"),
        children: [
          { path: "/onboarding", lazy: page(() => import("./pages/onboarding/Onboarding")) },
          {
            lazy: named(guards, "RequireAdmin"),
            children: [{ path: "/admin", lazy: page(() => import("./pages/admin/AdminPanel")) }],
          },
          {
            lazy: named(guards, "RequireProfile"),
            children: [
              {
                path: "/app",
                lazy: page(() => import("./components/layout/AppLayout")),
                children: [
                  { index: true, element: <Navigate to="match" replace /> },
                  { path: "match", lazy: page(() => import("./pages/app/RoomMatch")) },
                  { path: "feed", lazy: page(() => import("./pages/app/Feed")) },
                  { path: "map", lazy: page(() => import("./pages/app/MapView")) },
                  {
                    path: "messages",
                    lazy: page(() => import("./pages/app/Messages")),
                    children: [
                      { path: ":matchId", lazy: page(() => import("./pages/app/Chat")) },
                      { path: "g/:groupId", lazy: page(() => import("./pages/app/GroupChat")) },
                    ],
                  },
                  // Enlaces antiguos a grupos
                  { path: "groups/:groupId", lazy: page(() => import("./pages/app/GroupRedirect")) },
                  { path: "discover-groups", lazy: page(() => import("./pages/app/DiscoverGroups")) },
                  { path: "settings", lazy: page(() => import("./pages/app/Settings")) },
                  { path: "settings/preferences", lazy: page(() => import("./pages/app/EditPreferences")) },
                  { path: "likes", lazy: page(() => import("./pages/app/WhoLikedYou")) },
                  { path: "favorites", lazy: page(() => import("./pages/app/FavoritesPage")) },
                  { path: "searches", lazy: page(() => import("./pages/app/SavedSearches")) },
                  { path: "stats", lazy: page(() => import("./pages/app/ProviderStats")) },
                  { path: "top", lazy: page(() => import("./pages/app/TopPicks")) },
                  { path: "calculator", lazy: page(() => import("./pages/app/ExpensesCalculator")) },
                  { path: "compare", lazy: page(() => import("./pages/app/Compare")) },
                  { path: "applications", lazy: page(() => import("./pages/app/Applications")) },
                  { path: "contract", lazy: page(() => import("./pages/app/Contract")) },
                  { path: "ficha", lazy: page(() => import("./pages/app/LivingSheet")) },
                  { path: "visits", lazy: page(() => import("./pages/app/Visits")) },
                  { path: "quiz", lazy: page(() => import("./pages/app/RoomieQuiz")) },
                ],
              },
            ],
          },
        ],
      },
      { path: "*", lazy: page(() => import("./pages/NotFound")) },
    ],
  },
]);
