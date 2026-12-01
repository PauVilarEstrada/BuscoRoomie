import type { CapacitorConfig } from "@capacitor/cli";

/**
 * La app nativa abre la web de producción (mismo origen → mismas cookies
 * httpOnly, CSP y actualizaciones al instante, sin pasar por revisión).
 * APP_ORIGIN es el dominio definitivo, p. ej. https://convivo.app
 */
const origin = process.env.APP_ORIGIN ?? "https://convivo.example";

const config: CapacitorConfig = {
  appId: process.env.APP_ID ?? "app.convivo",
  appName: "Convivo",
  webDir: "www", // pantalla sin conexión si no hay red al abrir
  server: {
    url: origin,
    cleartext: false,
    allowNavigation: [new URL(origin).host],
    errorPath: "index.html",
  },
  android: { allowMixedContent: false, webContentsDebuggingEnabled: false },
  ios: { contentInset: "automatic", limitsNavigationsToAppBoundDomains: true },
};

export default config;
