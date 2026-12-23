import React from "react";
import ReactDOM from "react-dom/client";
import { RouterProvider } from "react-router";
import { initPwa } from "./lib/pwa";
import { initErrorReporting } from "./lib/errorReporter";
import { i18nReady } from "./lib/i18n";
import "@fontsource-variable/inter";
import "./index.css";

void (async () => {
  await i18nReady.catch(() => undefined);
  // La app se carga después del idioma: los textos calculados al importar cada módulo salen ya traducidos.
  const { router } = await import("./App");
  ReactDOM.createRoot(document.getElementById("root")!).render(
    <React.StrictMode>
      <RouterProvider router={router} />
    </React.StrictMode>,
  );
})();

// Enlace de invitación (?ref=CÓDIGO): se guarda para aplicarlo tras registrarse.
try {
  const ref = new URLSearchParams(location.search).get("ref");
  if (ref) sessionStorage.setItem("br-ref", ref.slice(0, 12));
} catch {
  /* almacenamiento bloqueado: la invitación no se aplica */
}

// PWA: instalación y service worker; registro propio de errores
initPwa();
initErrorReporting();
