import { defineConfig, devices } from "@playwright/test";

/**
 * E2E del flujo crítico contra la app real (Vite + API local + Postgres).
 * En local: npm run e2e (necesita DATABASE_URL y APP_SECRET en el entorno o en .env).
 */
const API_PORT = 8787;
const WEB_PORT = 5173;
const CI = Boolean(process.env.CI);

export default defineConfig({
  testDir: "e2e",
  timeout: 60_000,
  retries: CI ? 1 : 0,
  workers: 1,
  reporter: CI ? [["github"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: `http://localhost:${WEB_PORT}`,
    locale: "es-ES",
    trace: "off",
    // En entornos con Chromium preinstalado (p. ej. contenedores) se puede indicar su ruta.
    launchOptions: process.env.PW_CHROMIUM_PATH ? { executablePath: process.env.PW_CHROMIUM_PATH } : {},
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile", use: { ...devices["Pixel 7"] } },
    // iPad y tablets Android: Chromium con la pantalla y el agente táctil de cada uno.
    { name: "ipad", use: { ...devices["iPad Pro 11"], browserName: "chromium" }, testMatch: /launch\.spec\.ts/ },
    { name: "tablet", use: { ...devices["Galaxy Tab S4"], browserName: "chromium" }, testMatch: /launch\.spec\.ts/ },
  ],
  webServer: [
    {
      command: "npx tsx server/dev.ts",
      url: `http://localhost:${API_PORT}/api/health`,
      reuseExistingServer: !CI,
      timeout: 60_000,
    },
    {
      command: `npx vite --port ${WEB_PORT} --strictPort`,
      url: `http://localhost:${WEB_PORT}`,
      reuseExistingServer: !CI,
      timeout: 60_000,
    },
  ],
});
