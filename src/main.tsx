import React from "react";
import ReactDOM from "react-dom/client";
import { RouterProvider } from "react-router-dom";
import { router } from "./App";
import { initPwa } from "./lib/pwa";
import { initErrorReporting } from "./lib/errorReporter";
import { i18nReady } from "./lib/i18n";
import "@fontsource-variable/inter";
import "./index.css";

void (async () => {
  await i18nReady.catch(() => undefined);
  ReactDOM.createRoot(document.getElementById("root")!).render(
    <React.StrictMode>
      <RouterProvider router={router} />
    </React.StrictMode>,
  );
})();

// PWA: instalación y service worker; registro propio de errores
initPwa();
initErrorReporting();
